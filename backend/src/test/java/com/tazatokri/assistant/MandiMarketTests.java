package com.tazatokri.assistant;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;

import org.junit.jupiter.api.Test;

/** The assistant must answer from the market the owner named, or say it has no prices for it. */
class MandiMarketTests {

	private static final List<String> MARKETS = List.of("APMC Mumbai", "APMC Pune", "Pune(Moshi)", "Pune(Pimpri)");

	@Test
	void findsTheMarketHoweverItIsSaid() {
		for (String said : List.of("APMC Pune", "apmc pune", "Pune", "Pune APMC", "pune mandi"))
			assertThat(AssistantTools.findMarket(said, MARKETS)).as(said).isEqualTo("APMC Pune");
		assertThat(AssistantTools.findMarket("Moshi", MARKETS)).isEqualTo("Pune(Moshi)");
	}

	@Test
	void unknownOrMissingMarketIsNotGuessed() {
		assertThat(AssistantTools.findMarket("Delhi", MARKETS)).isNull();
		assertThat(AssistantTools.findMarket("mandi", MARKETS)).isNull();
		assertThat(AssistantTools.findMarket(null, MARKETS)).isNull();
	}
}
