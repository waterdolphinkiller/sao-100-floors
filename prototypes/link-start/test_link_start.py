#!/usr/bin/env python3
"""Offline tests for Link Start (no LLM, no network). Run: python prototypes/link-start/test_link_start.py"""

import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import link_start as L  # noqa: E402


class FakeLLM:
    def __init__(self, replies):
        self.replies = list(replies)
        self.calls = []

    def chat(self, messages):
        self.calls.append(messages)
        return self.replies.pop(0)


class LoaderTests(unittest.TestCase):
    def test_every_floor_loads_and_audits(self):
        for n in L.list_floor_numbers():
            floor = L.load_floor(n)
            checks = L.audit_floor(floor)
            self.assertTrue(checks, n)
            L.build_turn_message(L.World(floor), "看看四周", opening=True)  # must not raise

    def test_audit_report_renders(self):
        self.assertIn("| 樓層 |", L.render_audit(L.list_floor_numbers()[:2]))


class ClockTests(unittest.TestCase):
    ENV = {"climate": {"base_temp_c": {"day": 30, "night": 10},
                       "weather_cycle": [{"state": "clear", "probability": 0.5},
                                         {"state": "rain", "probability": 0.5}]},
           "tide": {"phases": [{"state": "low", "duration_hours": 1}, {"state": "high", "duration_hours": 1}]}}

    def floor(self, env):
        return L.Floor(99, Path("."), None, env, None, [], [], None)

    def test_default_day_and_interpolation(self):
        w = L.World(self.floor(self.ENV))
        self.assertEqual(w.phase()[0].id, "morning")
        self.assertEqual(w.temperature(), 10.0)
        w.advance(90)
        self.assertEqual(w.temperature(), 20.0)

    def test_weather_is_deterministic_per_slot(self):
        a = [L.weather_for_slot(self.ENV, 7, s) for s in range(20)]
        b = [L.weather_for_slot(self.ENV, 7, s) for s in range(20)]
        self.assertEqual(a, b)
        self.assertEqual({"clear", "rain"}, set(a))

    def test_secondary_cycle_discovered(self):
        w = L.World(self.floor(self.ENV))
        self.assertEqual(w.extra_cycle_state()["tide.phases"]["階段"], "low")
        w.advance(61)
        self.assertEqual(w.extra_cycle_state()["tide.phases"]["階段"], "high")

    def test_floor20_light_cycle(self):
        w = L.World(L.load_floor(20))
        self.assertEqual(w.cycle_source, "lighting.solar_cycle_120min")
        self.assertEqual(w.cycle_len, 120)


class RuleTests(unittest.TestCase):
    def npc(self, persona):
        return L.Npc(L.Doc(Path("npc-x.md"), {"name_zh": "X"}, "", []), persona)

    def test_routine_matching(self):
        n = self.npc({"daily_routine": {"morning": "a", "low_tide_4h": "b"}})
        self.assertEqual(L.routine_now(n, L.Phase("morning_shadow", "", 1, None, None, "", {})), "a")
        self.assertEqual(L.routine_now(n, [L.Phase("night", "", 1, None, None, "", {}),
                                           L.Phase("low_tide", "", 1, None, None, "", {})]), "b")

    def test_gate_from_boundaries(self):
        n = self.npc({"boundaries": ["只在玩家選擇黑暗精靈陣營（flag_f003_elfwar_side_dark）時作為友方出現"]})
        self.assertTrue(L.npc_gates(n, set()))
        self.assertFalse(L.npc_gates(n, {"flag_f003_elfwar_side_dark"}))

    def test_magic_detection_respects_negation(self):
        self.assertTrue(L.magic_violations("你舉起法杖施放火球"))
        self.assertFalse(L.magic_violations("這層沒有魔法，也沒有火球術"))

    def test_places_from_map_section(self):
        places = L.extract_places(L.load_floor(20).readme.body)
        self.assertIn("子午營", places)
        self.assertIn("沒有圍牆", places["子午營"])


class SessionTests(unittest.TestCase):
    def test_flags_whitelist_and_magic_retry(self):
        w = L.World(L.load_floor(20))
        flag = sorted(w.allowed_flags)[0]
        llm = FakeLLM(["你施放火球術。", f"你拔劍。\n<<SET {flag}>>\n<<SET flag_made_up>>"])
        out = L.Session(w, llm).act("攻擊")
        self.assertEqual(len(llm.calls), 2)
        self.assertIn(flag, w.flags)
        self.assertNotIn("flag_made_up", w.flags)
        self.assertIn("拒絕未定義旗標", out)
        self.assertNotIn("<<SET", out)
        self.assertEqual(w.minute, 5)

    def test_repetition_retry(self):
        w = L.World(L.load_floor(20))
        same = "霧裡只有滴水聲，你只能自己找路。" * 3
        llm = FakeLLM([same, same, "她轉過頭來。"])
        s = L.Session(w, llm)
        s.act("找人")
        out = s.act("再找一次")
        self.assertIn("重複敘述", out)
        self.assertEqual(len(llm.calls), 3)


if __name__ == "__main__":
    unittest.main()
