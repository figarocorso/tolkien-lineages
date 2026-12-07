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


if __name__ == "__main__":
    unittest.main()
