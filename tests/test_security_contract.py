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

    def test_dynamic_catalog_markup_escapes_text_and_attributes(self):
        self.assertIn("function escapeHTML(value)", SOURCE)
        self.assertIn("function safeImageUrl(value)", SOURCE)
        self.assertIn("function safeClass(value)", SOURCE)
        self.assertIn(r"split(/\s+/)", SOURCE)
        self.assertIn("${escapeHTML(product.name)}", SOURCE)
        self.assertIn("${escapeHTML(product.description)}", SOURCE)
        self.assertIn("${safeImageUrl(product.imageUrl)}", SOURCE)
        self.assertIn('id="priceChart${escapeHTML(product.id)}"', SOURCE)
        self.assertIn("parsed.protocol !== 'https:'", SOURCE)
        self.assertIn("raw.startsWith('//')", SOURCE)
        self.assertIn('value="${escapeHTML(mp.id)}" checked>', SOURCE)
        self.assertIn('<span class="ml-2">${escapeHTML(mp.name)}</span>', SOURCE)
        self.assertIn('value="${escapeHTML(option.value)}"', SOURCE)
        self.assertIn('<span class="ml-2">${escapeHTML(option.label)}</span>', SOURCE)

    def test_charts_degrade_gracefully_when_echarts_is_unavailable(self):
        self.assertIn("if (!window.echarts)", SOURCE)
        self.assertIn("График доступен при подключении библиотеки ECharts.", SOURCE)
        self.assertIn("История графика доступна при подключении библиотеки ECharts.", SOURCE)
        self.assertIn("const chart = window.echarts.init(chartElement);", SOURCE)

    def test_chart_tooltip_escapes_data_derived_html(self):
        self.assertIn("escapeHTML(params[0].name)", SOURCE)
        self.assertIn("escapeHTML(param.seriesName)", SOURCE)
        self.assertIn("safeChartColor(param.color)", SOURCE)
        self.assertIn("function safeChartColor(value)", SOURCE)
        self.assertIn("Number(param.value).toLocaleString('ru-RU')", SOURCE)

    def test_price_comparison_bar_width_is_finite_and_clamped(self):
        self.assertIn('range > 0 && Number.isFinite(offer.totalCost)', SOURCE)
        self.assertIn('Math.min(100, Math.max(0, ((offer.totalCost - minPrice) / range) * 100))', SOURCE)
        self.assertIn('window.MrVinogradRanking.rankComparableOffers', SOURCE)
        self.assertIn(': 0;', SOURCE)

    def test_search_results_use_persistent_favorites_without_claiming_live_prices(self):
        self.assertIn("function performSearch(query)", SOURCE)
        self.assertIn("appState.products.filter(product =>", SOURCE)
        self.assertIn("appState.favorites.includes(product.id)", SOURCE)
        self.assertIn("appState.saveState()", SOURCE)
        self.assertIn("Демонстрационная карточка — цена и наличие не проверены в магазине.", SOURCE)

    def test_demo_prices_are_not_randomized(self):
        self.assertIn("Демонстрационные данные.", SOURCE)
        self.assertIn("Детерминированная демонстрационная история", SOURCE)
        self.assertNotIn("Math.random() * 0.15", SOURCE)
        self.assertNotIn("Math.random() * 0.2 - 0.1", SOURCE)

    def test_search_results_support_price_range_and_sorting(self):
        self.assertIn("data-price-min", SOURCE)
        self.assertIn("data-price-max", SOURCE)
        self.assertIn("data-sort", SOURCE)
        self.assertIn("price-asc", SOURCE)
        self.assertIn("price-desc", SOURCE)
        self.assertIn("Проверьте диапазон цен.", SOURCE)
        self.assertIn("цены демонстрационные", SOURCE)


if __name__ == "__main__":
    unittest.main()

    def test_numeric_catalog_values_are_normalized_before_html_rendering(self):
        self.assertIn("function safeNumber(value, fallback = 0)", SOURCE)
        self.assertIn("Number.isFinite(number) ? number : fallback", SOURCE)
        self.assertIn("function formatPrice(value)", SOURCE)
        self.assertIn("${formatPrice(product.currentPrice)}", SOURCE)
        self.assertIn("${safeNumber(product.rating)}", SOURCE)
        self.assertIn("${Math.abs(safeNumber(priceChange))}", SOURCE)

