"""Tests for the knowledge graph: labelled edges between notes (SPEC/01 §6 relations)."""

from __future__ import annotations

import unittest

from support import tmp_vault
from vault.core.index import Index
from vault.errors import BadRequest


class IndexRelationsTest(unittest.TestCase):
    """The ``relations`` table and the queries the graph view runs."""

    def setUp(self) -> None:
        import tempfile
        from pathlib import Path

        self.tmp = Path(tempfile.mkdtemp(prefix="sv-rel-"))
        self.index = Index(self.tmp / "meta.sqlite")
        for path in ("graph/a.md", "graph/b.md", "graph/c.md"):
            self.index.upsert_file(path, blob_id=path, size=1)

    def tearDown(self) -> None:
        self.index.close()

    def test_set_get_and_dedupe(self) -> None:
        """A field is a type plus a note or a text value; repeats collapse into one row."""
        self.index.set_relations(
            "graph/a.md",
            [
                {"label": "همکار", "target": "graph/b.md"},
                {"label": "همکار", "target": "graph/b.md"},
                {"label": "", "target": "graph/c.md"},
                {"label": "متولد", "value": "۱۳۶۰"},
            ],
        )
        self.assertEqual(
            self.index.get_relations("graph/a.md"),
            [
                {"label": "متولد", "target": "", "value": "۱۳۶۰"},
                {"label": "همکار", "target": "graph/b.md", "value": ""},
            ],
        )
        self.index.set_relations("graph/a.md", [])
        self.assertEqual(self.index.get_relations("graph/a.md"), [])

    def test_text_value_is_not_an_edge(self) -> None:
        """A plain text row shows in the infobox and stays out of the graph."""
        self.index.set_relations(
            "graph/a.md",
            [{"label": "نقش", "value": "مدیر"}, {"label": "همکار", "target": "graph/b.md"}],
        )
        fields = self.index.relations_of("graph/a.md")["out"]
        self.assertEqual([(f["label"], f["value"], f["path"]) for f in fields],
                         [("نقش", "مدیر", None), ("همکار", "", "graph/b.md")])
        graph = self.index.graph()
        self.assertEqual(len(graph["edges"]), 1)
        self.assertEqual(len(graph["nodes"]), 2)

    def test_entity_search_matches_name_field_and_target(self) -> None:
        """An entity is found by its name, by a field name, by a value, or by what it links to."""
        self.index.set_relations(
            "graph/a.md",
            [{"label": "نقش", "value": "مدیر فنی"}, {"label": "شرکت", "target": "graph/b.md"}],
        )
        by_name = self.index.search_entities("a.md")
        self.assertEqual([hit["path"] for hit in by_name], ["graph/a.md"])
        self.assertEqual(len(by_name[0]["fields"]), 2)
        self.assertEqual([hit["path"] for hit in self.index.search_entities("مدیر فنی")], ["graph/a.md"])
        self.assertEqual([hit["path"] for hit in self.index.search_entities("شرکت")], ["graph/a.md"])
        # «b» has no fields of its own, so its hit is found by name and carries an empty infobox;
        # the note that links to it matches too (who is connected to it is part of the answer).
        by_target = self.index.search_entities("b.md")
        self.assertEqual([hit["path"] for hit in by_target], ["graph/a.md", "graph/b.md"])
        self.assertEqual(by_target[1]["fields"], [])
        self.assertEqual(self.index.search_entities("هیچ‌چیز"), [])

    def test_relations_of_both_directions(self) -> None:
        """``relations_of`` reports what a note points at and what points at it."""
        self.index.set_relations("graph/a.md", [{"label": "همکار", "target": "graph/b.md"}])
        result = self.index.relations_of("graph/b.md")
        self.assertEqual(result["out"], [])
        self.assertEqual([(e["label"], e["path"]) for e in result["in"]], [("همکار", "graph/a.md")])

    def test_graph_skips_dead_targets(self) -> None:
        """An edge whose target no longer exists is not part of the graph."""
        self.index.set_relations("graph/a.md", [{"label": "همکار", "target": "graph/b.md"}])
        self.index.delete_file("graph/b.md")
        graph = self.index.graph()
        self.assertEqual(graph["edges"], [])
        self.assertEqual(graph["nodes"], [])

    def test_move_repoints_targets(self) -> None:
        """Moving a note (or its folder) rewrites the edges that point at it."""
        self.index.set_relations("graph/a.md", [{"label": "همکار", "target": "graph/b.md"}])
        self.index.move("graph/b.md", "people/b.md")
        self.assertEqual(
            self.index.relations_of("people/b.md")["in"][0]["path"], "graph/a.md"
        )
        self.assertEqual(self.index.get_relations("graph/a.md")[0]["target"], "people/b.md")

    def test_delete_purges_incoming_edges(self) -> None:
        """Deleting a note removes the edges that pointed at it, so a re-created path is clean."""
        self.index.set_relations("graph/a.md", [{"label": "همکار", "target": "graph/b.md"}])
        self.index.delete_file("graph/b.md")
        self.index.upsert_file("graph/b.md", blob_id="fresh", size=1)
        self.assertEqual(self.index.relations_of("graph/b.md")["in"], [])

    def test_graph_incremental_top_and_seed_expansion(self) -> None:
        """Incremental graph loads highest-degree nodes first, then expands from in-view seeds."""
        for name in ("d", "e", "f", "g"):
            self.index.upsert_file(f"graph/{name}.md", blob_id=name, size=1)
        # Degrees:
        # a: 4 (to b, c, d, from e)
        # b: 3 (from a, to f, to g)
        # c: 2 (from a, to f)
        # f: 2 (from b, from c)
        # d: 1, e: 1, g: 1
        self.index.set_relations(
            "graph/a.md",
            [
                {"label": "r1", "target": "graph/b.md"},
                {"label": "r2", "target": "graph/c.md"},
                {"label": "r3", "target": "graph/d.md"},
            ],
        )
        self.index.set_relations("graph/e.md", [{"label": "r4", "target": "graph/a.md"}])
        self.index.set_relations(
            "graph/b.md",
            [
                {"label": "r5", "target": "graph/f.md"},
                {"label": "r6", "target": "graph/g.md"},
            ],
        )
        self.index.set_relations("graph/c.md", [{"label": "r7", "target": "graph/f.md"}])

        initial = self.index.graph(limit=2)
        self.assertEqual([n["path"] for n in initial["nodes"]], ["graph/a.md", "graph/b.md"])
        self.assertTrue(all(n["type"] == "graph" for n in initial["nodes"]))
        self.assertEqual(initial["total_nodes"], 7)
        self.assertEqual(initial["total_edges"], 7)
        self.assertTrue(initial["has_more"])
        self.assertEqual([(e["from"], e["to"]) for e in initial["edges"]], [("graph/a.md", "graph/b.md")])

        # Expand with only b.md in view: neighbors of b.md not yet loaded are f (deg 2) and g (deg 1).
        # c (deg 2) is connected to a, not b, so it must NOT be loaded here.
        step1 = self.index.graph(
            limit=2,
            seeds=["graph/b.md"],
            exclude=["graph/a.md", "graph/b.md"],
        )
        self.assertEqual([n["path"] for n in step1["nodes"]], ["graph/f.md", "graph/g.md"])
        self.assertTrue(step1["has_more"])
        self.assertEqual(
            sorted((e["from"], e["to"]) for e in step1["edges"]),
            [("graph/b.md", "graph/f.md"), ("graph/b.md", "graph/g.md")],
        )

        # Expand with a.md in view: remaining neighbors of a.md are c (deg 2), d (deg 1), e (deg 1).
        step2 = self.index.graph(
            limit=3,
            seeds=["graph/a.md"],
            exclude=["graph/a.md", "graph/b.md", "graph/f.md", "graph/g.md"],
        )
        self.assertEqual(
            [n["path"] for n in step2["nodes"]],
            ["graph/c.md", "graph/d.md", "graph/e.md"],
        )
        self.assertFalse(step2["has_more"])
        # Includes c->f (connecting new c to already-loaded f) plus a->c, a->d, e->a.
        self.assertEqual(
            sorted((e["from"], e["to"]) for e in step2["edges"]),
            [
                ("graph/a.md", "graph/c.md"),
                ("graph/a.md", "graph/d.md"),
                ("graph/c.md", "graph/f.md"),
                ("graph/e.md", "graph/a.md"),
            ],
        )


class SessionRelationsTest(unittest.TestCase):
    """The write path: validation, the journal op, and the graph payload."""

    def setUp(self) -> None:
        self.session = tmp_vault()
        self.session.write_file("graph/علی.md", "# علی\n".encode())
        self.session.write_file("graph/نجم.md", "# نجم\n".encode())

    def tearDown(self) -> None:
        self.session.close()

    def test_set_relations_returns_both_directions(self) -> None:
        """Setting a note's edges is visible from the other end too."""
        result = self.session.set_relations(
            "graph/علی.md", [{"label": "مدیرعامل", "target": "graph/نجم.md"}]
        )
        self.assertEqual(result["out"][0]["path"], "graph/نجم.md")
        reverse = self.session.relations("graph/نجم.md")
        self.assertEqual([(e["label"], e["path"]) for e in reverse["in"]], [("مدیرعامل", "graph/علی.md")])
        self.assertEqual(len(self.session.graph()["edges"]), 1)

    def test_unknown_target_is_rejected(self) -> None:
        """A typo in the target is an error, not an invisible edge."""
        with self.assertRaises(BadRequest):
            self.session.set_relations("graph/علی.md", [{"label": "x", "target": "graph/هیچ.md"}])

    def test_a_plain_value_needs_no_note(self) -> None:
        """An infobox row may be text only — but a row with neither value nor note is refused."""
        result = self.session.set_relations("graph/علی.md", [{"label": "نقش", "value": "مدیر"}])
        self.assertEqual(result["out"][0]["value"], "مدیر")
        self.assertEqual(result["out"][0]["path"], None)
        self.assertEqual(self.session.graph()["edges"], [])
        with self.assertRaises(BadRequest):
            self.session.set_relations("graph/علی.md", [{"label": "نقش"}])

    def test_relations_sync_through_the_journal(self) -> None:
        """Another client applies the edge from the journal op."""
        self.session.set_relations("graph/علی.md", [{"label": "مدیرعامل", "target": "graph/نجم.md"}])
        ops = [
            op
            for op in self.session.index.conn.execute("SELECT json FROM journal_out").fetchall()
            if '"rel"' in str(op["json"])
        ]
        self.assertEqual(len(ops), 1)
        self.assertIn("مدیرعامل", str(ops[0]["json"]))


if __name__ == "__main__":
    unittest.main()
