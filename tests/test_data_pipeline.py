import json
import unittest
from pathlib import Path

from scripts.process_data import PUBLIC_DATA_DIR, process_all


class DataPipelineTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls.summary = process_all()
        cls.tree = json.loads(
            (PUBLIC_DATA_DIR / "elros-elrond-ancestry.json").read_text(encoding="utf-8")
        )

    def test_total_and_ancestry_counts(self) -> None:
        self.assertGreaterEqual(self.summary["totalCharacters"], 600)
        self.assertEqual(self.tree["stats"]["totalCharacters"], 50)
        self.assertEqual(len(self.tree["nodes"]), 50)

    def test_elros_and_elrond_dual_parents(self) -> None:
        nodes = self.tree["nodes"]
        self.assertEqual(nodes["elrond"]["parents"], ["earendil", "elwing"])
        self.assertEqual(nodes["elros"]["parents"], ["earendil", "elwing"])
        self.assertEqual(nodes["earendil"]["parents"], ["tuor", "idril"])
        self.assertEqual(nodes["elwing"]["parents"], ["dior", "nimloth"])

    def test_weights_and_wiki_links_valid(self) -> None:
        for cid, node in self.tree["nodes"].items():
            self.assertIn(node["weight"], {1, 2, 3, 4, 5}, f"Invalid weight for {cid}")
            self.assertTrue(
                node["links"]["fandom"].startswith("https://lotr.fandom.com/wiki/"),
                f"Missing fandom link for {cid}",
            )
            self.assertTrue(
                node["links"]["tolkienGateway"].startswith("https://tolkiengateway.net/wiki/"),
                f"Missing gateway link for {cid}",
            )

    def test_all_five_trees_and_bilingual_bios_and_tags(self) -> None:
        expected_trees = [
            "elros-elrond-ancestry",
            "aragorn-arwen-ancestry",
            "galadriel-finrod-ancestry",
            "galadriel-elrond-ancestry",
            "noldor-elves",
            "sindar-teleri",
            "woodland-elves",
        ]
        for tree_id in expected_trees:
            path = PUBLIC_DATA_DIR / f"{tree_id}.json"
            self.assertTrue(path.exists(), f"Missing generated tree {tree_id}")
            data = json.loads(path.read_text(encoding="utf-8"))
            self.assertGreaterEqual(len(data["nodes"]), 6)
            for cid, node in data["nodes"].items():
                self.assertTrue(node["bio"].strip(), f"Empty Spanish bio for {cid}")
                self.assertTrue(node["bioEn"].strip(), f"Empty English bioEn for {cid}")
                self.assertNotEqual(
                    node["bio"],
                    node["bioEn"],
                    f"Missing Spanish translation for {cid} in {tree_id}",
                )
                self.assertEqual(len(node["tags"]), len(node["tagsEn"]))
                if "Maker of the Silmarils" in node["tagsEn"]:
                    self.assertIn("Creador de los Silmarils", node["tags"])
                if "Bearer of Nenya" in node["tagsEn"]:
                    self.assertIn("Portadora de Nenya", node["tags"])

    def test_noldor_elves_tree_structure(self) -> None:
        data = json.loads(
            (PUBLIC_DATA_DIR / "noldor-elves.json").read_text(encoding="utf-8")
        )
        self.assertEqual(data["direction"], "descendants-down")
        self.assertEqual(data["rootPair"]["ids"], ["finwe"])
        self.assertIn("feanor", data["nodes"])
        self.assertIn("celebrimbor", data["nodes"])
        self.assertIn("gilgalad", data["nodes"])
        self.assertIn("galadriel", data["nodes"])

    def test_aragorn_curated_dunedain_bridge(self) -> None:
        data = json.loads(
            (PUBLIC_DATA_DIR / "aragorn-arwen-ancestry.json").read_text(encoding="utf-8")
        )
        nodes = data["nodes"]
        self.assertEqual(data["rootPair"]["relation"], "spouses")
        self.assertEqual(data["rootPair"]["ids"], ["aragorn", "arwen"])
        self.assertEqual(nodes["arathorn2"]["parents"], ["dunedain-bridge"])
        self.assertEqual(nodes["dunedain-bridge"]["parents"], ["isildur"])
        self.assertEqual(nodes["isildur"]["parents"], ["elendil"])


if __name__ == "__main__":
    unittest.main()
