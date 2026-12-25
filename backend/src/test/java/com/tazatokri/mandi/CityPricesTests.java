package com.tazatokri.mandi;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;

import java.math.BigDecimal;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.util.List;
import java.util.concurrent.atomic.AtomicReference;

import org.junit.jupiter.api.Test;

import com.sun.net.httpserver.HttpServer;
import com.tazatokri.catalog.UnitType;
import com.tazatokri.catalog.Vegetable;
import com.tazatokri.common.BadRequestException;

/** Prices per city from the mandi file, and the optional daily download. */
class CityPricesTests {

	private static final LocalDate D24 = LocalDate.of(2026, 12, 24);
	private static final LocalDate D23 = LocalDate.of(2026, 12, 23);

	private static MandiPrice row(LocalDate day, String market, String commodity, String perQuintal) {
		MandiPrice p = new MandiPrice();
		p.setPriceDate(day);
		p.setMarket(market);
		p.setCommodity(commodity);
		p.setModalPrice(new BigDecimal(perQuintal));
		return p;
	}

	private static Vegetable veg(long id, String name) {
		Vegetable v = new Vegetable();
		v.setId(id);
		v.setNameEn(name);
		v.setBaseUnit(UnitType.KG);
		return v;
	}

	@Test
	void marketsBelongToTheirCity() {
		assertThat(CityPrices.city("APMC Pune")).isEqualTo("Pune");
		assertThat(CityPrices.city("Pune(Moshi)")).isEqualTo("Pune");
		assertThat(CityPrices.city("APMC  VASAI")).isEqualTo("Vasai");
		assertThat(CityPrices.city("Mumbai-Onion & Potato Market")).isEqualTo("Mumbai");
		assertThat(CityPrices.city("APMC Ratnagiri (Nachane)")).isEqualTo("Ratnagiri");
		assertThat(CityPrices.city("APMC Pimpalgaon Baswant")).isEqualTo("Pimpalgaon baswant");
	}

	@Test
	void averagesTheCitysMarketsAndRemembersTheDayBefore() {
		var p = CityPrices.forCity("Pune", List.of(row(D24, "APMC Pune", "Onion", "1900"), row(D24, "Pune(Moshi)", "Onion", "2100"),
				row(D24, "APMC Mumbai", "Onion", "3000"), row(D23, "APMC Pune", "Onion", "1500")), List.of(veg(1, "Onion (Kanda)"))).get(1L);
		assertThat(p.perKg()).isEqualByComparingTo("20.00");
		assertThat(p.previousPerKg()).isEqualByComparingTo("15.00");
		assertThat(p.allMarketsPerKg()).isEqualByComparingTo("23.33");
		assertThat(p.cityPrice()).isTrue();
	}

	@Test
	void aPriceInTheWrongUnitIsNotUsed() { // APMC Pune, 24 Dec 2026: radish at 0.13 a kg
		var p = CityPrices.forCity("Pune", List.of(row(D24, "APMC Pune", "Raddish", "13"), row(D24, "APMC Nagpur", "Raddish", "800"),
				row(D24, "APMC Mumbai", "Raddish", "1200")), List.of(veg(1, "Radish (Mula)"))).get(1L);
		assertThat(p.cityPrice()).isFalse();
		assertThat(p.perKg()).isEqualByComparingTo("10.00");
	}

	@Test
	void ourOwnNameWinsUnlessTheCityOnlyHasTheOtherSpelling() {
		var shop = List.of(veg(1, "French Beans"));
		var beans = row(D24, "APMC Pune", "Beans", "5000");
		assertThat(CityPrices.forCity("Pune", List.of(beans, row(D24, "APMC Mumbai", "French Beans(Frasbean)", "6000")), shop)
				.get(1L).perKg()).isEqualByComparingTo("50.00");
		assertThat(CityPrices.forCity("Pune", List.of(beans, row(D24, "APMC Pune", "French Beans(Frasbean)", "6000")), shop)
				.get(1L).perKg()).isEqualByComparingTo("60.00");
	}

	@Test
	void downloadKeepsOnlyOurState() throws Exception {
		AtomicReference<String> asked = new AtomicReference<>();
		HttpServer server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
		server.createContext("/", x -> {
			asked.set(x.getRequestURI().getQuery());
			byte[] body = "state,district,market,commodity,variety,grade,arrival_date,min_price,max_price,modal_price\nMaharashtra,Pune,APMC Pune,Onion,Local,FAQ,25/12/2026,1000,2800,1900\nKerala,Kollam,Kollam,Onion,Local,FAQ,25/12/2026,1,2,3\n"
					.getBytes(StandardCharsets.UTF_8);
			x.sendResponseHeaders(200, body.length);
			x.getResponseBody().write(body);
			x.close();
		});
		server.start();
		try {
			MandiPriceService service = mock(MandiPriceService.class);
			new MandiPriceFetcher(service, "test-key", "Maharashtra", "http://127.0.0.1:" + server.getAddress().getPort()).fetch();
			var csv = org.mockito.ArgumentCaptor.forClass(String.class);
			verify(service).importCsv(csv.capture());
			var rows = MandiCsv.parse(csv.getValue()).rows();
			assertThat(rows).hasSize(1);
			assertThat(rows.getFirst().market()).isEqualTo("APMC Pune");
			assertThat(asked.get()).contains("filters[state.keyword]=Maharashtra", "format=csv");
		} finally {
			server.stop(0);
		}
	}

	@Test
	void withoutAKeyNothingIsAsked() {
		MandiPriceService service = mock(MandiPriceService.class);
		var fetcher = new MandiPriceFetcher(service, "", "Maharashtra", "http://127.0.0.1:1");
		assertThat(fetcher.isConfigured()).isFalse();
		assertThatThrownBy(fetcher::fetch).isInstanceOf(BadRequestException.class);
		verify(service, never()).importCsv(anyString());
	}
}
