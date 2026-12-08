from pathlib import Path
import unittest


SOURCE = Path("index.html").read_text(encoding="utf-8")


class FrontendSecurityContractTests(unittest.TestCase):
    def test_search_history_is_rendered_as_text(self):
        self.assertIn("queryLabel.textContent = query;", SOURCE)
        self.assertIn("label.textContent = query;", SOURCE)
        self.assertNotIn('<span class="dark:text-gray-300">${query}</span>', SOURCE)
        self.assertNotIn('<span>${query}</span>', SOURCE)

    def test_backup_import_is_bounded_and_versioned(self):
        self.assertIn("data.format !== 'mrv-store-backup'", SOURCE)
        self.assertIn("data.version !== 1", SOURCE)
        self.assertIn("file.size > 1024 * 1024", SOURCE)
        self.assertIn("Number.isSafeInteger(id)", SOURCE)

    def test_state_is_persisted_as_one_versioned_record(self):
        self.assertIn("localStorage.setItem('mrv-store-state'", SOURCE)
        self.assertIn("value.format !== 'mrv-store-state'", SOURCE)
        self.assertIn("value.version !== 1", SOURCE)
        self.assertNotIn("localStorage.setItem('favorites'", SOURCE)

    def test_demo_prices_are_not_randomized(self):
        self.assertIn("Демонстрационные данные.", SOURCE)
        self.assertIn("Детерминированная демонстрационная история", SOURCE)
        self.assertNotIn("Math.random() * 0.15", SOURCE)
        self.assertNotIn("Math.random() * 0.2 - 0.1", SOURCE)


if __name__ == "__main__":
    unittest.main()
