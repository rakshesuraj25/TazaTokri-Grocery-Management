package com.tazatokri.assistant;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.EnumSet;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Component;

import com.tazatokri.ai.CustomerListService;
import com.tazatokri.catalog.VegetableResponse;
import com.tazatokri.catalog.VegetableService;
import com.tazatokri.delivery.DeliveryHoursService;
import com.tazatokri.delivery.DeliveryOrderResponse;
import com.tazatokri.delivery.DeliveryRules;
import com.tazatokri.delivery.DeliveryService;
import com.tazatokri.inventory.BuyListService;
import com.tazatokri.pricing.PriceEffectService;
import com.tazatokri.mandi.MandiPriceService;
import com.tazatokri.order.OrderFlowService;
import com.tazatokri.order.OrderResponse;
import com.tazatokri.order.OrderService;
import com.tazatokri.order.OrderStatus;
import com.tazatokri.pricing.VegetablePrice;
import com.tazatokri.pricing.VegetablePriceRepository;
import com.tazatokri.report.BoughtTogetherService;
import com.tazatokri.report.BusinessIntelligenceReport;
import com.tazatokri.report.DaySummaryService;
import com.tazatokri.report.MissedSalesService;
import com.tazatokri.report.ReportService;
import com.tazatokri.report.TrendingService;
import com.tazatokri.report.VegetableProfit;
import com.tazatokri.retention.QuietRegularsService;
import com.tazatokri.user.Role;

/**
 * Phase 5.7–5.11: the only things the assistant can do. Every tool only reads (or fills in a list that a person has to
 * check and save, see {@link AssistantForms}), checks the caller's role,
 * and returns plain data without phone numbers, addresses or other customers' details. The AI never sees
 * the database; it asks for a tool by name and gets this data back.
 */
@Component
public class AssistantTools {

	/** Who is asking. {@code phone} stays on the server: tools use it to find the caller's own orders. */
	public record Caller(Long userId, String phone, Role role) {}

	/** A tool's name, what the AI is told about it, its parameters (JSON schema), and who may use it. */
	public record Tool(String name, String description, Map<String, Object> parameters, Set<Role> roles) {}

	static final Set<Role> OWNER = EnumSet.of(Role.OWNER);
	static final Set<Role> SHOP = EnumSet.of(Role.OWNER, Role.STAFF);
	static final Set<Role> EVERYONE = EnumSet.allOf(Role.class);
	static final int MAX_LINES = 20;

	private final DaySummaryService daySummary;
	private final MissedSalesService missedSales;
	private final ReportService reports;
	private final BuyListService buyList;
	private final TrendingService trending;
	private final BoughtTogetherService together;
	private final QuietRegularsService quietRegulars;
	private final MandiPriceService mandi;
	private final VegetableService vegetables;
	private final VegetablePriceRepository prices;
	private final OrderService customerOrders;
	private final OrderFlowService shopOrders;
	private final DeliveryService deliveries;
	private final DeliveryRules rules;
	private final CustomerListService listReader;
	private final GuideService guide;
	private final Clock clock;
	private PriceEffectService priceEffect;
	private AssistantForms forms;

	public AssistantTools(DaySummaryService daySummary, MissedSalesService missedSales, ReportService reports,
			BuyListService buyList, TrendingService trending, BoughtTogetherService together,
			QuietRegularsService quietRegulars, MandiPriceService mandi, VegetableService vegetables,
			VegetablePriceRepository prices, OrderService customerOrders, OrderFlowService shopOrders,
			DeliveryService deliveries, DeliveryRules rules, CustomerListService listReader,
			GuideService guide, Clock clock) {
		this.daySummary = daySummary;
		this.missedSales = missedSales;
		this.reports = reports;
		this.buyList = buyList;
		this.trending = trending;
		this.together = together;
		this.quietRegulars = quietRegulars;
		this.mandi = mandi;
		this.vegetables = vegetables;
		this.prices = prices;
		this.customerOrders = customerOrders;
		this.shopOrders = shopOrders;
		this.deliveries = deliveries;
		this.rules = rules;
		this.listReader = listReader;
		this.guide = guide;
		this.clock = clock;
	}

	@Autowired(required = false)
	void setPriceEffect(PriceEffectService priceEffect) {
		this.priceEffect = priceEffect;
	}

	@Autowired(required = false)
	void setForms(AssistantForms forms) {
		this.forms = forms;
	}

	private static Map<String, Object> noParams() {
		return Map.of("type", "object", "properties", Map.of());
	}

	private static Map<String, Object> params(String name, String type, String description) {
		return Map.of("type", "object", "properties", Map.of(name, Map.of("type", type, "description", description)));
	}

	private static Map<String, Object> field(String type, String description) {
		return Map.of("type", type, "description", description);
	}

	/** A list of objects with these fields. */
	private static Map<String, Object> list(String description, Map<String, Object> fields, String required) {
		return Map.of("type", "array", "description", description,
				"items", Map.of("type", "object", "properties", fields, "required", List.of(required)));
	}

	/** Every tool, with the roles that may use it. */
	public static final List<Tool> ALL = List.of(
			new Tool("prices_today", "Today's selling price and whether each vegetable is in stock. Prices are per base unit (kg, bunch or piece).", noParams(), EVERYONE),
			new Tool("shop_rules", "Delivery rules: minimum order, delivery fee, free delivery above, order cut-off time, whether the shop is taking orders, number of delivery pincodes.", noParams(), EVERYONE),
			new Tool("app_help", "Short instructions for the screens this person uses in the TazaTokri app.", noParams(), EnumSet.of(Role.CUSTOMER, Role.DELIVERY)),
			new Tool("search_guide", "Searches the shop's own guide: how to do something in the app and the shop's ways of working (bills, orders, packing, refunds, wastage, purchases, prices, cash, deliveries). Use it for every 'how do I' or 'what if' question.", params("question", "string", "The question in full, in the person's own language."), SHOP),
			new Tool("prepare_prices", "Fills in new selling prices for the owner to check. The app shows a button that opens the filled list; nothing changes until the owner presses Save there. Use it when asked to set, change, raise or lower prices, or to use the suggested prices.", Map.of("type", "object", "properties", Map.of(
					"items", list("One entry for each vegetable or group.", Map.of(
							"who", field("string", "A vegetable, in the words used, or a group: ALL (everything that has a price), NO_PRICE (in the shop without a price), or a category such as 'leafy', 'everyday' or 'roots'."),
							"price", field("number", "The new price in rupees for one kg, bunch or piece."),
							"change", field("number", "Instead of price: rupees up (5) or down (-2)."),
							"percent", field("number", "Instead of price: percent up (10) or down (-10)."),
							"suggested", field("boolean", "Instead of price: true to use the app's suggested price.")), "who")),
					"required", List.of("items")), OWNER),
			new Tool("prepare_purchase", "Fills in a purchase form. With items: the stock the person says has come. Without items (owner only): from tomorrow's buy list, one form per supplier. The app shows a button that opens each filled form; nothing is saved until the person checks it and presses Save. Use it when asked to add stock, or to make, prepare or fill a purchase or buying list.", Map.of("type", "object", "properties", Map.of(
					"items", list("What came. Leave empty to use the buy list.", Map.of(
							"name", field("string", "The vegetable, in the words used."),
							"quantity", field("number", "How much, in kg, bunches or pieces, as the vegetable is sold. Work it out when sacks or crates are named with their weight; ask when the weight is not known."),
							"rate", field("number", "What one kg, bunch or piece cost, in rupees. Leave out when it was not said."),
							"total", field("number", "Instead of rate: what all of it cost, in rupees.")), "name"),
					"days", field("integer", "For the buy list: enough for 1, 2 or 3 days. Default 1."),
					"supplier", field("string", "The supplier, if one was named. Leave empty for all."))), SHOP),
			new Tool("today_summary", "Today's sales so far vs yesterday, counter bills, online orders, top seller, most wasted, wastage cost, profit after wastage, and warnings (cash difference, cancelled bills, sold below cost, slow movers, negative stock).", noParams(), OWNER),
			new Tool("missed_sales", "Sales missed in a month: packed short, not packed, cancelled by shop or customer, payment ran out of time, days a vegetable was switched off, complaints. Per vegetable in rupees.", params("month", "string", "Month as YYYY-MM. Leave empty for this month."), OWNER),
			new Tool("vegetable_profit", "Per vegetable for the last N days: quantity sold, revenue, estimated cost, gross profit, margin, wastage and net profit; loss-making items marked.", params("days", "integer", "7 or 30. Default 7."), OWNER),
			new Tool("buy_list", "Tomorrow's suggested purchase list grouped by the cheapest supplier, from expected demand and current stock. Also the festivals and fasting days of the next 10 days with the vegetables people usually buy for them.", noParams(), OWNER),
			new Tool("price_effect", "Per vegetable, its cheaper days against its dearer days in the last 90 days: price, amount sold per day and what was left after the buying cost. Say that it shows what went together, not a proven cause. Vegetables with too few days are only counted.", noParams(), OWNER),
			new Tool("trending", "Vegetables selling clearly more this week than in the three weeks before.", noParams(), SHOP),
			new Tool("bought_together", "Pairs of vegetables most often bought in the same order in the last 90 days.", noParams(), OWNER),
			new Tool("quiet_regulars", "How many regular customers are overdue compared with their own usual gap between orders. Names and phones are not given; the owner sees them on the Marketing page.", noParams(), OWNER),
			new Tool("mandi_prices", "Latest saved mandi (wholesale) prices per kg next to our price per kg, flagged when we sell below mandi or above 2.5 times it. Always tell the person the date and which market the prices are from.", params("market", "string", "The market the person named, for example 'APMC Pune'. Leave empty for the shop's nearest mandi; 'ALL' gives the average of all markets."), OWNER),
			new Tool("stock_levels", "Current stock of each vegetable in its base unit.", noParams(), SHOP),
			new Tool("orders_today", "Today's online orders: count by status, and each order's number, token, status and number of items. No customer details.", noParams(), SHOP),
			new Tool("my_orders", "The signed-in customer's own last 10 orders: number, date, status, total and items.", noParams(), EnumSet.of(Role.CUSTOMER)),
			new Tool("read_shopping_list", "Turns a shopping list the customer typed (any language, one item per line or comma separated) into matching vegetables and amounts. The app then offers to add them to the basket.", params("text", "string", "The list exactly as the customer wrote it."), EnumSet.of(Role.CUSTOMER)),
			new Tool("my_deliveries", "The signed-in rider's deliveries: order number, delivery status, payment method, cash to collect, number of items. No addresses or phone numbers; those are on the rider screen.", noParams(), EnumSet.of(Role.DELIVERY)));

	public static List<Tool> forRole(Role role) {
		return ALL.stream().filter(t -> t.roles().contains(role)).toList();
	}

	/** Runs a tool for the caller. Refuses tools the caller's role may not use. */
	public Object run(String name, Map<String, Object> args, Caller caller) {
		Tool tool = ALL.stream().filter(t -> t.name().equals(name)).findFirst().orElse(null);
		if (tool == null) return Map.of("error", "unknown tool");
		if (!tool.roles().contains(caller.role())) return Map.of("error", "not allowed for this user");
		return switch (name) {
			case "prices_today" -> pricesToday();
			case "shop_rules" -> shopRules();
			case "app_help" -> Map.of("help", help(caller.role()));
			case "search_guide" -> guide.search(AssistantService.mask(text(args, "question")), caller.role());
			case "prepare_prices" -> forms == null ? Map.of("error", "not available") : forms.prices(items(args));
			case "prepare_purchase" -> preparePurchase(args, caller);
			case "today_summary" -> daySummary.today();
			case "missed_sales" -> missedSalesFor(text(args, "month"));
			case "vegetable_profit" -> vegetableProfit(number(args, "days", 7));
			case "buy_list" -> buyList.tomorrow(1);
			case "price_effect" -> priceEffect == null ? Map.of("error", "not available") : priceEffect.report();
			case "trending" -> trendingNow();
			case "bought_together" -> together.topPairs();
			case "quiet_regulars" -> quietCount();
			case "mandi_prices" -> mandiPrices(text(args, "market"));
			case "stock_levels" -> stockLevels();
			case "orders_today" -> ordersToday();
			case "my_orders" -> myOrders(caller);
			case "read_shopping_list" -> listReader.read(text(args, "text"));
			case "my_deliveries" -> myDeliveries(caller);
			default -> Map.of("error", "unknown tool");
		};
	}

	/** Says which market the numbers are from, and never passes off the average as the market that was asked for. */
	private Object mandiPrices(String asked) {
		var c = mandi.compare(null, null); // the shop's nearest mandi
		if (c.date() == null) return Map.of("note", "no mandi price file has been loaded yet");
		if (asked != null && !asked.isBlank()) {
			boolean all = MandiPriceService.ALL_MARKETS.equalsIgnoreCase(asked);
			String market = all ? MandiPriceService.ALL_MARKETS : findMarket(asked, c.markets());
			if (market == null) {
				return Map.of("error", "no saved prices for that market; say so and offer another market or the average of all",
						"markets", c.markets());
			}
			c = mandi.compare(null, market);
		}
		Map<String, Object> out = new LinkedHashMap<>();
		out.put("date", String.valueOf(c.date()));
		out.put("pricesFrom", c.market() != null ? c.market() : "average of " + c.markets().size() + " markets");
		if (c.missingMarket() != null) out.put("note", c.missingMarket() + " has no prices on this day");
		out.put("lines", c.lines());
		return out;
	}

	/** "pune", "Pune APMC" and "APMC Pune" all mean the main yard; an exact name always wins. */
	static String findMarket(String asked, List<String> markets) {
		if (asked == null || asked.isBlank()) return null;
		for (String m : markets) if (m.trim().equalsIgnoreCase(asked.trim())) return m;
		String place = asked.toLowerCase(java.util.Locale.ROOT).replaceAll("\\b(apmc|mandi|market)\\b", " ").trim();
		if (place.isEmpty()) return null;
		for (String m : markets) if (m.trim().equalsIgnoreCase("APMC " + place)) return m;
		return markets.stream().filter(m -> m.toLowerCase(java.util.Locale.ROOT).contains(place)).findFirst().orElse(null);
	}

	private static String text(Map<String, Object> args, String key) {
		Object v = args == null ? null : args.get(key);
		return v == null ? null : v.toString().trim();
	}

	private static int number(Map<String, Object> args, String key, int fallback) {
		Object v = args == null ? null : args.get(key);
		if (v instanceof Number n) return n.intValue();
		try {
			return v == null ? fallback : Integer.parseInt(v.toString().trim());
		} catch (NumberFormatException e) {
			return fallback;
		}
	}

	private Object pricesToday() {
		Map<Long, BigDecimal> current = new HashMap<>();
		for (VegetablePrice p : prices.findAllCurrent()) current.put(p.getVegetable().getId(), p.getPricePerUnit());
		List<Map<String, Object>> out = new ArrayList<>();
		for (VegetableResponse v : vegetables.listActive()) {
			Map<String, Object> m = new LinkedHashMap<>();
			m.put("id", v.id());
			m.put("name", v.nameEn());
			m.put("nameMr", v.nameMr());
			m.put("nameHi", v.nameHi());
			m.put("unit", v.baseUnit());
			m.put("price", current.get(v.id()));
			m.put("inStock", v.available());
			out.add(m);
		}
		return Map.of("vegetables", out);
	}

	/** One line of a purchase form the assistant filled in. */
	public record FormLine(Long vegetableId, String name, String unit, BigDecimal quantity, BigDecimal rate) {}

	/** A purchase form to open and check. {@code supplierId} is null when no supplier is known. */
	public record PurchaseForm(Long supplierId, String supplierName, List<FormLine> items, BigDecimal estimatedTotal) {}

	public record PurchaseForms(int days, List<PurchaseForm> forms, String note) {}

	/** What the person says has come, or the owner's buy list. Saving stays with a person, on the purchase form. */
	private Object preparePurchase(Map<String, Object> args, Caller caller) {
		String supplier = text(args, "supplier");
		List<Map<String, Object>> items = items(args);
		if (!items.isEmpty()) return forms == null ? Map.of("error", "not available") : forms.stock(items, supplier);
		if (caller.role() != Role.OWNER) {
			return Map.of("error", "ask which vegetables came and how much; the buy list is for the owner only");
		}
		return fromBuyList(number(args, "days", 1), supplier);
	}

	/** The objects in {@code items}; anything else the AI put there is left out. */
	@SuppressWarnings("unchecked")
	private static List<Map<String, Object>> items(Map<String, Object> args) {
		return args == null || !(args.get("items") instanceof List<?> list) ? List.of()
				: list.stream().filter(Map.class::isInstance).map(i -> (Map<String, Object>) i).toList();
	}

	private PurchaseForms fromBuyList(int days, String supplier) {
		int cover = Math.max(1, Math.min(3, days));
		String wanted = supplier == null ? "" : supplier.toLowerCase(java.util.Locale.ROOT);
		List<PurchaseForm> forms = buyList.tomorrow(cover).groups().stream()
				.filter(g -> wanted.isEmpty()
						|| g.supplierName() != null && g.supplierName().toLowerCase(java.util.Locale.ROOT).contains(wanted))
				.map(g -> new PurchaseForm(g.supplierId(), g.supplierName(), g.lines().stream()
						.map(l -> new FormLine(l.vegetableId(), l.nameEn(), l.unit(), l.suggestedQty(), l.rate())).toList(),
						g.estimatedTotal()))
				.toList();
		return new PurchaseForms(cover, forms, forms.isEmpty()
				? "Nothing to buy was found, so no form was filled."
				: "Filled but NOT saved. The person must open each form, check it and press Save.");
	}

	/** Optional, so tests without it work. */
	private DeliveryHoursService deliveryHours;

	@Autowired(required = false)
	public void setDeliveryHours(DeliveryHoursService deliveryHours) {
		this.deliveryHours = deliveryHours;
	}

	private Object shopRules() {
		DeliveryRules.Snapshot s = rules.getSnapshot();
		Map<String, Object> m = new LinkedHashMap<>();
		m.put("takingOrders", s.storeOpen());
		m.put("minimumOrder", s.minOrder());
		m.put("deliveryFee", s.fee());
		m.put("freeDeliveryAbove", s.freeAbove());
		m.put("orderCutoffTime", s.cutoff() == null ? null : s.cutoff().toString());
		if (deliveryHours != null) m.put("deliveryRounds", deliveryHours.current());
		m.put("deliveryPincodes", s.pincodes() == null ? 0 : s.pincodes().size());
		return m;
	}

	private Object missedSalesFor(String month) {
		String m = month;
		try {
			if (m != null && !m.isBlank()) YearMonth.parse(m);
			else m = YearMonth.now(clock).toString();
		} catch (RuntimeException e) {
			m = YearMonth.now(clock).toString();
		}
		MissedSalesService.Report r = missedSales.forMonth(m);
		List<MissedSalesService.Line> top = r.lines().stream()
				.sorted(Comparator.comparing(MissedSalesService.Line::missedAmount).reversed())
				.limit(MAX_LINES).toList();
		return new MissedSalesService.Report(r.month(), r.from(), r.to(), r.availabilityHistoryFrom(), r.totals(), top);
	}

	private Object vegetableProfit(int days) {
		int d = days >= 30 ? 30 : 7;
		LocalDate today = LocalDate.now(clock);
		List<VegetableProfit.Line> lines = reports.intelligence(today.minusDays(d - 1L), today).vegetableProfit();
		return Map.of("days", d, "from", today.minusDays(d - 1L).toString(), "to", today.toString(),
				"vegetables", lines.size() > 40 ? lines.subList(0, 40) : lines);
	}

	private Object trendingNow() {
		List<Long> ids = trending.trendingIds();
		List<String> names = new ArrayList<>();
		for (VegetableResponse v : vegetables.listActive()) if (ids.contains(v.id())) names.add(v.nameEn());
		return Map.of("trending", names);
	}

	private Object quietCount() {
		QuietRegularsService.QuietRegularsDto d = quietRegulars.list();
		return Map.of("overdueRegulars", d.customers().size(), "lookedBackDays", d.windowDays(),
				"seeNamesOn", "Marketing page");
	}

	private Object stockLevels() {
		LocalDate today = LocalDate.now(clock);
		List<Map<String, Object>> out = new ArrayList<>();
		for (BusinessIntelligenceReport.ValuationLine l : reports.intelligence(today, today).inventoryValuation().items()) {
			out.add(Map.of("name", l.nameEn(), "unit", l.baseUnit(), "stock", l.currentStock()));
		}
		return Map.of("stock", out);
	}

	private Object ordersToday() {
		List<OrderResponse> list = shopOrders.listForStaff(LocalDate.now(clock), null, null);
		Map<OrderStatus, Integer> byStatus = new LinkedHashMap<>();
		List<Map<String, Object>> orders = new ArrayList<>();
		for (OrderResponse o : list) {
			byStatus.merge(o.status(), 1, Integer::sum);
			if (orders.size() < 30) {
				Map<String, Object> m = new LinkedHashMap<>();
				m.put("order", o.id());
				m.put("token", o.dailyToken());
				m.put("status", o.status());
				m.put("items", o.items() == null ? 0 : o.items().size());
				orders.add(m);
			}
		}
		return Map.of("total", list.size(), "byStatus", byStatus, "orders", orders);
	}

	private Object myOrders(Caller caller) {
		List<Map<String, Object>> out = new ArrayList<>();
		for (OrderResponse o : customerOrders.list(caller.phone(), 0)) {
			if (out.size() >= 10) break;
			Map<String, Object> m = new LinkedHashMap<>();
			m.put("order", o.id());
			m.put("placed", o.createdAt() == null ? null : o.createdAt().toLocalDate().toString());
			m.put("deliveryDate", o.deliveryDate() == null ? null : o.deliveryDate().toString());
			m.put("status", o.status());
			m.put("delivery", o.deliveryStatus());
			m.put("payment", o.paymentMethod());
			m.put("total", o.finalTotal() != null ? o.finalTotal() : o.estimatedTotal());
			List<Map<String, Object>> items = new ArrayList<>();
			if (o.items() != null) {
				for (OrderResponse.Item i : o.items()) {
					items.add(Map.of("name", String.valueOf(i.vegetableName()), "qty",
							i.actualQuantity() != null ? i.actualQuantity() : i.quantity(), "unit", String.valueOf(i.baseUnit())));
				}
			}
			m.put("items", items);
			out.add(m);
		}
		return Map.of("orders", out);
	}

	private Object myDeliveries(Caller caller) {
		List<Map<String, Object>> out = new ArrayList<>();
		for (DeliveryOrderResponse d : deliveries.myOrders(caller.phone())) {
			Map<String, Object> m = new LinkedHashMap<>();
			m.put("order", d.orderId());
			m.put("status", d.deliveryStatus());
			m.put("payment", d.paymentMethod());
			m.put("cashToCollect", d.amountToCollect());
			m.put("items", d.items() == null ? 0 : d.items().size());
			out.add(m);
		}
		return Map.of("deliveries", out);
	}

	/** Plain instructions per role, so answers about the app match the real screens. */
	static String help(Role role) {
		return switch (role) {
			case CUSTOMER -> "Shop page: tap + on a vegetable to add it; the basket button shows the total. "
					+ "Have a list? Tap 'Have a shopping list? Paste it here' and check the items before they go in the basket. Checkout: choose address, delivery date and "
					+ "pay by cash on delivery or online. Account page: your orders, 'Order again', your usual items, "
					+ "loyalty points. An order can be cancelled from the order page before it is packed.";
			case DELIVERY -> "My deliveries: start a delivery, call or navigate from the order card, ask the customer for "
					+ "the OTP, take a proof photo if needed, collect cash for cash-on-delivery orders, then mark delivered. "
					+ "If no one is home, mark failed with a reason and return the order to the shop.";
			case OWNER, STAFF -> "Use the search_guide tool.";
		};
	}
}
