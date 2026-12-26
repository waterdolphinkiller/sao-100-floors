#!/usr/bin/env python3
"""Unit tests for scripts/check_autonomous_agent_pr.py (Issue #936)."""

from __future__ import annotations

import datetime
import json
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "scripts"))

import check_autonomous_agent_pr as gate  # noqa: E402

CONFIG_PATH = ROOT / ".github" / "autonomous-agents.json"

VALID_AUTO_BODY = """\
## 🤖 AI 協作聲明（AI Disclosure）

- [ ] 純人類原創
- [ ] 使用 AI 輔助發想、結構補全或翻譯，並已由本人逐字審校
- [x] 經登記之自主 AI 帳號獨立製作（未經真人逐字審校）
"""

HUMAN_AI_BODY = """\
## 🤖 AI 協作聲明（AI Disclosure）

- [ ] 純人類原創
- [x] 使用 AI 輔助發想、結構補全或翻譯，並已由本人逐字審校
- [ ] 經登記之自主 AI 帳號獨立製作（未經真人逐字審校）
"""


def make_pr(
    number: int = 900,
    author: str = "Cardinal-git",
    draft: bool = False,
    body: str = VALID_AUTO_BODY,
    additions: int = 20,
    deletions: int = 5,
    files: list[gate.ChangedFile] | None = None,
    commit_authors: list[str] | None = None,
) -> gate.PullRequestInfo:
    if files is None:
        files = [gate.ChangedFile("systems/cardinal/convert_floors.py", additions=additions, deletions=deletions)]
    return gate.PullRequestInfo(
        number=number,
        author=author,
        draft=draft,
        body=body,
        additions=additions,
        deletions=deletions,
        files=files,
        commit_authors=commit_authors or [],
    )


class TestAutonomousAgentGate(unittest.TestCase):
    def setUp(self) -> None:
        self.config = gate.load_config(CONFIG_PATH)
        self.today = datetime.date(2026, 12, 26)

    def test_repo_config_loads_cleanly_and_blocks_all_denied_paths(self) -> None:
        agent = gate.find_agent(self.config, "cardinal-git")
        self.assertIsNotNone(agent)
        self.assertEqual(agent["operator"], "HentaiP")
        self.assertEqual(agent["status"], "trial")
        for must_deny in (
            ".github/autonomous-agents.json",
            ".github/pull_request_template.md",
            ".github/workflows/autonomous-agent-gate.yml",
            "scripts/validate_floors.py",
            "scripts/test_validate_floors.py",
            "scripts/check_autonomous_agent_pr.py",
            "scripts/test_check_autonomous_agent_pr.py",
            "tools/ledger/rules.json",
            "LICENSE",
            "LICENSE-CODE",
            "docs/shared/seed-port/LICENSE",
            "systems/foo/LICENSE-MIT",
            "CONTRIBUTING.md",
            "CONTRIBUTING.en.md",
            "AI_COLLABORATION.md",
            "AGENTS.md",
            "docs/AGENTS.md",
            "CLAUDE.md",
            "floors/floor-001/CLAUDE.md",
            "GOVERNANCE.md",
            "MAINTAINERS.md",
            "rfcs/0007-cardinal-agent.md",
            "lore/world-charter.md",
            "lore/CONFLICT_AND_EDIT_POLICY.md",
        ):
            self.assertIsNotNone(
                gate.path_matches_any(must_deny, self.config["denied_paths"]),
                f"Expected `{must_deny}` to be denied",
            )

    def test_malformed_config_fails_closed(self) -> None:
        with tempfile.TemporaryDirectory() as td:
            bad = Path(td) / "bad.json"
            bad.write_text("{not valid json", encoding="utf-8")
            with self.assertRaises(json.JSONDecodeError):
                gate.load_config(bad)

            bad_status = Path(td) / "bad_status.json"
            bad_status.write_text(
                json.dumps(
                    {
                        "denied_paths": [".github/**"],
                        "agents": [{"account": "Cardinal-git", "operator": "HentaiP", "status": "rogue"}],
                    }
                ),
                encoding="utf-8",
            )
            with self.assertRaises(ValueError):
                gate.load_config(bad_status)

    def test_human_normal_pr_passes_even_touching_governance_files(self) -> None:
        pr = make_pr(
            author="waterdolphinkiller",
            body=HUMAN_AI_BODY,
            files=[gate.ChangedFile(".github/autonomous-agents.json"), gate.ChangedFile("GOVERNANCE.md")],
        )
        res = gate.evaluate_pr(pr, self.config, [], today=self.today)
        self.assertTrue(res.ok, res.errors)
        self.assertFalse(res.is_autonomous_agent)

    def test_human_pr_with_autonomous_agent_commits_warns_without_blocking(self) -> None:
        pr = make_pr(
            author="human-keeper",
            body=HUMAN_AI_BODY,
            commit_authors=["human-keeper", "Cardinal-git"],
        )
        res = gate.evaluate_pr(pr, self.config, [], today=self.today)
        self.assertTrue(res.ok, res.errors)
        self.assertFalse(res.is_autonomous_agent)
        self.assertTrue(any("Cardinal-git" in n for n in res.notes))

    def test_human_cannot_check_autonomous_ai_box(self) -> None:
        pr = make_pr(author="some-human", body=VALID_AUTO_BODY)
        res = gate.evaluate_pr(pr, self.config, [], today=self.today)
        self.assertFalse(res.ok)
        self.assertIn("白名單", "\n".join(res.errors))

    def test_registered_agent_valid_small_pr_passes(self) -> None:
        pr = make_pr(number=876, additions=40, deletions=10)
        res = gate.evaluate_pr(pr, self.config, [pr], today=self.today)
        self.assertTrue(res.ok, res.errors)
        self.assertEqual(res.ready_count, 1)
        self.assertEqual(res.large_ready_count, 0)

    def test_suspended_agent_blocked_even_on_draft(self) -> None:
        cfg = json.loads(json.dumps(self.config))
        cfg["agents"][0]["status"] = "suspended"
        pr = make_pr(draft=True)
        res = gate.evaluate_pr(pr, cfg, [], today=self.today)
        self.assertFalse(res.ok)
        self.assertIn("suspended", "\n".join(res.errors))

    def test_denied_path_blocked_case_insensitive_rename_delete_and_draft(self) -> None:
        pr = make_pr(
            draft=True,
            files=[
                gate.ChangedFile(".GitHub/autonomous-agents.json"),
                gate.ChangedFile("docs/renamed.md", previous_filename="GOVERNANCE.md", status="renamed"),
                gate.ChangedFile(".github/workflows/a.yml", previous_filename="docs/a.yml", status="renamed"),
                gate.ChangedFile("./scripts/validate_demos.py", status="removed"),
            ],
        )
        res = gate.evaluate_pr(pr, self.config, [], today=self.today)
        self.assertFalse(res.ok)
        err = "\n".join(res.errors)
        self.assertIn(".GitHub/autonomous-agents.json", err)
        self.assertIn("GOVERNANCE.md", err)
        self.assertIn(".github/workflows/a.yml", err)
        self.assertIn("scripts/validate_demos.py", err)

    def test_parent_traversal_and_symlinks_and_submodules_blocked_even_on_draft(self) -> None:
        pr = make_pr(
            draft=True,
            files=[
                gate.ChangedFile("docs/../.github/x.yml"),
                gate.ChangedFile("docs/x", mode="120000", status="added"),
                gate.ChangedFile("vendor/sub", mode="160000", status="added"),
            ],
        )
        res = gate.evaluate_pr(pr, self.config, [], today=self.today)
        self.assertFalse(res.ok)
        err = "\n".join(res.errors)
        self.assertIn("..", err)
        self.assertIn("120000", err)
        self.assertIn("160000", err)

        # Removing an existing symlink should not be blocked by symlink-creation guard
        pr_rm = make_pr(files=[gate.ChangedFile("docs/old-link", mode="120000", status="removed")])
        res_rm = gate.evaluate_pr(pr_rm, self.config, [], today=self.today)
        self.assertTrue(res_rm.ok, res_rm.errors)

    def test_contradictory_or_missing_disclosure_rejected(self) -> None:
        both_body = VALID_AUTO_BODY.replace(
            "- [ ] 使用 AI 輔助", "- [x] 使用 AI 輔助"
        )
        res_both = gate.evaluate_pr(make_pr(body=both_body), self.config, [], today=self.today)
        self.assertFalse(res_both.ok)
        self.assertIn("自相矛盾", "\n".join(res_both.errors))

        empty_body = "## 🤖 AI 協作聲明\n\n- [ ] 純人類原創\n- [ ] 使用 AI 輔助……逐字審校\n- [ ] 經登記之自主 AI 帳號獨立製作\n"
        res_ready = gate.evaluate_pr(make_pr(draft=False, body=empty_body), self.config, [], today=self.today)
        self.assertFalse(res_ready.ok)
        self.assertIn("第 3 格", "\n".join(res_ready.errors))

        res_draft = gate.evaluate_pr(make_pr(draft=True, body=empty_body), self.config, [], today=self.today)
        self.assertTrue(res_draft.ok, res_draft.errors)
        self.assertTrue(any("Draft 提醒" in w for w in res_draft.warnings))

    def test_ready_queue_cap_5_and_drafts_do_not_count(self) -> None:
        existing = [make_pr(number=901 + i, additions=10, deletions=5) for i in range(5)]
        pr6 = make_pr(number=910, additions=10, deletions=5)
        res = gate.evaluate_pr(pr6, self.config, existing, today=self.today)
        self.assertFalse(res.ok)
        self.assertIn("6 支", "\n".join(res.errors))
        self.assertIn("上限 5 支", "\n".join(res.errors))

        pr6_draft = make_pr(number=910, draft=True, additions=10, deletions=5)
        res_draft = gate.evaluate_pr(pr6_draft, self.config, existing, today=self.today)
        self.assertTrue(res_draft.ok, res_draft.errors)
        self.assertEqual(res_draft.ready_count, 5)

    def test_large_or_shared_ready_cap_2_does_not_block_small_pr(self) -> None:
        large1 = make_pr(number=876, additions=787, deletions=60)
        large2 = make_pr(
            number=865,
            additions=20,
            deletions=5,
            files=[gate.ChangedFile("docs/shared/seed-port/scene-port.js", additions=20, deletions=5)],
        )
        small3 = make_pr(number=864, additions=2, deletions=2)
        res_small = gate.evaluate_pr(small3, self.config, [large1, large2], today=self.today)
        self.assertTrue(res_small.ok, res_small.errors)
        self.assertEqual(res_small.ready_count, 3)
        self.assertEqual(res_small.large_ready_count, 2)

        large3 = make_pr(number=920, additions=350, deletions=10)
        res_large = gate.evaluate_pr(large3, self.config, [large1, large2], today=self.today)
        self.assertFalse(res_large.ok)
        self.assertIn("中大型", "\n".join(res_large.errors))
        self.assertIn("上限 2 支", "\n".join(res_large.errors))

    def test_trial_expiry_warns_by_default_and_blocks_if_configured(self) -> None:
        after = datetime.date(2027, 1, 26)
        pr = make_pr()
        res_warn = gate.evaluate_pr(pr, self.config, [], today=after)
        self.assertTrue(res_warn.ok, res_warn.errors)
        self.assertTrue(any("試行期已於" in w for w in res_warn.warnings))

        cfg_block = json.loads(json.dumps(self.config))
        cfg_block["defaults"]["trial_expiry_mode"] = "block"
        res_block = gate.evaluate_pr(pr, cfg_block, [], today=after)
        self.assertFalse(res_block.ok)
        self.assertIn("試行期已於", "\n".join(res_block.errors))

    def test_floor_touch_adds_advisory_note(self) -> None:
        pr = make_pr(files=[gate.ChangedFile("floors/floor-003/npcs/npc-kizmel.md", additions=2, deletions=2)])
        res = gate.evaluate_pr(pr, self.config, [], today=self.today)
        self.assertTrue(res.ok, res.errors)
        self.assertEqual(res.touched_floors, ["floor-003"])
        self.assertTrue(any("floor-003" in n for n in res.notes))

    def test_non_denied_paths_and_shared_prefix_boundary(self) -> None:
        for allowed in (
            "systems/cardinal/convert_floors.py",
            "systems/cardinal/test_convert_floors.py",
            "scripts/test_floor_028_shell.mjs",
            "lore/CROSS_FLOOR_THREADS.md",
            "floors/floor-001/README.md",
            "docs/shared_other/note.js",
            "MYLICENSE.txt",
        ):
            self.assertIsNone(
                gate.path_matches_any(allowed, self.config["denied_paths"]),
                f"Unexpected deny for `{allowed}`",
            )
        pr_not_shared = make_pr(files=[gate.ChangedFile("docs/shared_other/note.js", additions=10, deletions=0)])
        self.assertFalse(
            gate.is_pr_large_or_shared(
                pr_not_shared,
                line_threshold=300,
                shared_globs=self.config["defaults"]["shared_module_globs"],
            )
        )

    def test_case_insensitive_agent_match(self) -> None:
        pr = make_pr(author="CARDINAL-GIT", files=[gate.ChangedFile("GOVERNANCE.md")])
        res = gate.evaluate_pr(pr, self.config, [], today=self.today)
        self.assertFalse(res.ok)
        self.assertTrue(res.is_autonomous_agent)

    def test_cli_event_path_human_fast_path(self) -> None:
        with tempfile.TemporaryDirectory() as td:
            tdp = Path(td)
            ev = tdp / "event.json"
            summary = tdp / "summary.md"
            ev.write_text(
                json.dumps(
                    {
                        "pull_request": {
                            "number": 950,
                            "draft": False,
                            "user": {"login": "normal-human"},
                            "body": HUMAN_AI_BODY,
                            "additions": 10,
                            "deletions": 2,
                        }
                    }
                ),
                encoding="utf-8",
            )
            rc = gate.main(["--config", str(CONFIG_PATH), "--event-path", str(ev), "--summary", str(summary)])
            self.assertEqual(rc, 0)
            self.assertIn("✅ PASS", summary.read_text(encoding="utf-8"))

            ev.write_text(
                json.dumps(
                    {
                        "pull_request": {
                            "number": 951,
                            "draft": False,
                            "user": {"login": "normal-human"},
                            "body": VALID_AUTO_BODY,
                            "additions": 10,
                            "deletions": 2,
                        }
                    }
                ),
                encoding="utf-8",
            )
            rc_bad = gate.main(["--config", str(CONFIG_PATH), "--event-path", str(ev), "--summary", ""])
            self.assertEqual(rc_bad, 1)

    def test_checkboxes_inside_fences_or_html_comments_are_ignored(self) -> None:
        human_quoting = (
            HUMAN_AI_BODY
            + "\n```markdown\n- [x] 經登記之自主 AI 帳號獨立製作（範例）\n```\n"
            + "<!-- - [x] 經登記之自主 AI 帳號獨立製作 -->\n"
        )
        res_human = gate.evaluate_pr(make_pr(author="normal-human", body=human_quoting), self.config, [], today=self.today)
        self.assertTrue(res_human.ok, res_human.errors)

        agent_fenced = "```markdown\n- [x] 經登記之自主 AI 帳號獨立製作\n```\n"
        res_agent = gate.evaluate_pr(make_pr(body=agent_fenced), self.config, [], today=self.today)
        self.assertFalse(res_agent.ok)
        self.assertIn("第 3 格", "\n".join(res_agent.errors))

    def test_workflow_file_uses_readonly_pull_request_target_on_base_sha(self) -> None:
        wf = (ROOT / ".github" / "workflows" / "autonomous-agent-gate.yml").read_text(encoding="utf-8")
        self.assertIn("pull_request_target:", wf)
        self.assertIn("contents: read", wf)
        self.assertIn("pull-requests: read", wf)
        self.assertNotIn("write", wf)
        self.assertIn("github.event.pull_request.base.sha", wf)
        self.assertNotIn("github.event.pull_request.body", wf)
        self.assertIn("scripts/check_autonomous_agent_pr.py", wf)


if __name__ == "__main__":
    unittest.main()
