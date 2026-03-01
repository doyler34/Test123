"""
Patch Impact Engine
====================
Parses raw patch note text and assigns:
  - Tag (buffed / nerfed / drop_rate_change / crafting_change / price_change)
  - PatchImpactWeight multiplier used by the prediction model
  - Confidence score

Approach:
  Keyword-rule extraction with weighted scoring.
  No LLM dependency — fully deterministic and offline-capable.
"""

from __future__ import annotations
import re
from dataclasses import dataclass
from typing import List, Tuple, Optional
from enum import Enum


class PatchTag(str, Enum):
    BUFFED           = "buffed"
    NERFED           = "nerfed"
    DROP_RATE_CHANGE = "drop_rate_change"
    CRAFTING_CHANGE  = "crafting_change"
    PRICE_CHANGE     = "price_change"
    NEUTRAL          = "neutral"


@dataclass
class PatchImpact:
    item_keyword:   str           # raw matched token (e.g. "T5_PLANKS", "Planks")
    tag:            PatchTag
    description:    str
    impact_weight:  float         # multiplier: >1 bullish, <1 bearish, =1 neutral
    confidence:     float         # 0-1


# ─────────────────────────────────────────────────────────────
# Rule tables
# ─────────────────────────────────────────────────────────────

BUFF_PATTERNS: List[Tuple[re.Pattern, float]] = [
    (re.compile(r"increas(?:ed?|ing)\s+drop\s+rate", re.I), 1.30),
    (re.compile(r"increased?\s+(?:yield|output|amount)", re.I), 1.25),
    (re.compile(r"reduced?\s+(?:cost|price|fee|silver\s+cost)", re.I), 1.20),
    (re.compile(r"buff(?:ed)?", re.I), 1.15),
    (re.compile(r"bonus\s+added", re.I), 1.15),
    (re.compile(r"availability\s+increased", re.I), 0.90),   # more supply = lower price
    (re.compile(r"now\s+(?:craftable|available)", re.I), 1.10),
]

NERF_PATTERNS: List[Tuple[re.Pattern, float]] = [
    (re.compile(r"decreas(?:ed?|ing)\s+drop\s+rate", re.I), 0.70),
    (re.compile(r"decreased?\s+(?:yield|output|amount)", re.I), 0.75),
    (re.compile(r"increased?\s+(?:cost|price|fee|silver\s+cost)", re.I), 0.80),
    (re.compile(r"nerfed?", re.I), 0.80),
    (re.compile(r"removed?\s+(?:drop|recipe|availability)", re.I), 0.60),
    (re.compile(r"no\s+longer\s+(?:drops?|craftable|available)", re.I), 0.55),
]

DROP_RATE_PATTERNS = [
    re.compile(r"drop\s+rate", re.I),
    re.compile(r"mob\s+loot", re.I),
    re.compile(r"dungeon\s+chest", re.I),
    re.compile(r"gathering\s+(?:bonus|rate)", re.I),
]

CRAFTING_PATTERNS = [
    re.compile(r"crafting\s+(?:cost|recipe|requirement|material)", re.I),
    re.compile(r"refin(?:ing|ement)\s+bonus", re.I),
    re.compile(r"focus\s+cost", re.I),
    re.compile(r"resource\s+return", re.I),
]

PRICE_PATTERNS = [
    re.compile(r"(?:vendor|shop)\s+price", re.I),
    re.compile(r"silver\s+(?:cost|price|value)", re.I),
    re.compile(r"tax\s+(?:rate|increase|decrease)", re.I),
    re.compile(r"market\s+(?:fee|tax)", re.I),
]

# Known item name tokens (extend from live item list at runtime)
ITEM_TOKENS = [
    "planks", "metal bar", "cloth", "leather", "stone block",
    "ore", "wood", "fiber", "hide", "potion", "food",
    "t4", "t5", "t6", "t7", "t8",
]


class PatchImpactEngine:

    def parse(self, raw_text: str, patch_version: str = "unknown") -> List[PatchImpact]:
        """
        Split patch text into sentences, scan for item mentions,
        classify tag, compute impact_weight.
        """
        impacts: List[PatchImpact] = []
        sentences = self._split_sentences(raw_text)

        for sentence in sentences:
            item_kws = self._extract_item_keywords(sentence)
            if not item_kws:
                continue

            tag, weight, conf = self._classify(sentence)

            for kw in item_kws:
                impacts.append(PatchImpact(
                    item_keyword=kw,
                    tag=tag,
                    description=sentence.strip(),
                    impact_weight=round(weight, 4),
                    confidence=round(conf, 4),
                ))

        return impacts

    # ─────────────────────────────────────────────────────────
    # Internal helpers
    # ─────────────────────────────────────────────────────────

    def _classify(self, text: str) -> Tuple[PatchTag, float, float]:
        """Returns (tag, impact_weight, confidence)."""

        # Check sub-categories first (more specific)
        for pattern in DROP_RATE_PATTERNS:
            if pattern.search(text):
                for bp, w in BUFF_PATTERNS:
                    if bp.search(text):
                        return PatchTag.DROP_RATE_CHANGE, w, 0.85
                for np, w in NERF_PATTERNS:
                    if np.search(text):
                        return PatchTag.DROP_RATE_CHANGE, w, 0.85
                return PatchTag.DROP_RATE_CHANGE, 1.0, 0.60

        for pattern in CRAFTING_PATTERNS:
            if pattern.search(text):
                for bp, w in BUFF_PATTERNS:
                    if bp.search(text):
                        return PatchTag.CRAFTING_CHANGE, w, 0.82
                for np, w in NERF_PATTERNS:
                    if np.search(text):
                        return PatchTag.CRAFTING_CHANGE, w, 0.82
                return PatchTag.CRAFTING_CHANGE, 1.0, 0.55

        for pattern in PRICE_PATTERNS:
            if pattern.search(text):
                for bp, w in BUFF_PATTERNS:
                    if bp.search(text):
                        return PatchTag.PRICE_CHANGE, w, 0.80
                for np, w in NERF_PATTERNS:
                    if np.search(text):
                        return PatchTag.PRICE_CHANGE, w, 0.80
                return PatchTag.PRICE_CHANGE, 1.0, 0.55

        # Generic buff/nerf
        for bp, w in BUFF_PATTERNS:
            if bp.search(text):
                return PatchTag.BUFFED, w, 0.75

        for np, w in NERF_PATTERNS:
            if np.search(text):
                return PatchTag.NERFED, w, 0.75

        return PatchTag.NEUTRAL, 1.0, 0.40

    def _extract_item_keywords(self, text: str) -> List[str]:
        found = []
        text_lower = text.lower()
        for token in ITEM_TOKENS:
            if token in text_lower:
                found.append(token)
        # Also match patterns like T4_PLANKS, T5_METAL_BAR
        albion_ids = re.findall(r"\bT[4-8]_[A-Z_]+\b", text)
        found.extend(albion_ids)
        return list(set(found))

    @staticmethod
    def _split_sentences(text: str) -> List[str]:
        # Split on sentence boundaries or bullet points
        parts = re.split(r"(?<=[.!?])\s+|(?=\n[-•*])", text)
        return [p.strip() for p in parts if len(p.strip()) > 10]

    # ─────────────────────────────────────────────────────────
    # Aggregate weight for a given item across all patches
    # ─────────────────────────────────────────────────────────

    def aggregate_weight(self, impacts: List[PatchImpact], item_keyword: str) -> float:
        """
        Returns a combined PatchImpactWeight for use in the prediction model.
        Weights from multiple patches are multiplicatively combined,
        decayed by confidence.
        """
        combined = 1.0
        for imp in impacts:
            if item_keyword.lower() not in imp.item_keyword.lower():
                continue
            # Weighted blend toward neutral (1.0) based on confidence
            effective_weight = 1.0 + (imp.impact_weight - 1.0) * imp.confidence
            combined *= effective_weight
        return round(combined, 4)
