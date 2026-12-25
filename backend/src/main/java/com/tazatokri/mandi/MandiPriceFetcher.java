package com.tazatokri.mandi;

import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.List;
import java.util.Locale;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import com.tazatokri.common.BadRequestException;

/**
 * Gets the day's mandi prices from the government's open data site (data.gov.in), the same table the owner can
 * download as a CSV file. Needs a free key (DATA_GOV_API_KEY); without one the owner loads the file by hand.
 * Only the state's name is sent. The key is part of the address, so the address is never logged.
 */
@Component
public class MandiPriceFetcher {

	private static final Logger log = LoggerFactory.getLogger(MandiPriceFetcher.class);
	private static final String SITE = "https://api.data.gov.in";
	private static final String TABLE = "/resource/9ef84268-d588-465a-a308-a864a43d0070";
	private static final int MAX_ROWS = 10_000;

	private final MandiPriceService service;
	private final String apiKey;
	private final String state;
	private final String site;

	@Autowired
	public MandiPriceFetcher(MandiPriceService service, @Value("${app.mandi.api-key:}") String apiKey,
			@Value("${app.mandi.state:Maharashtra}") String state) {
		this(service, apiKey, state, SITE);
	}

	/** For tests: another address than the government's. */
	MandiPriceFetcher(MandiPriceService service, String apiKey, String state, String site) {
		this.service = service;
		this.apiKey = apiKey == null ? "" : apiKey.trim();
		this.state = state;
		this.site = site;
	}

	public boolean isConfigured() {
		return !apiKey.isEmpty();
	}

	public MandiPriceService.ImportResult fetch() {
		if (!isConfigured()) throw new BadRequestException("Automatic mandi prices are not set up. Load a price file instead.");
		return service.importCsv(onlyState(download(), state));
	}

	private String download() {
		String url = site + TABLE + "?api-key=" + enc(apiKey) + "&format=csv&offset=0&limit=" + MAX_ROWS
				+ "&" + enc("filters[state.keyword]") + "=" + enc(state);
		try (HttpClient client = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(10)).build()) {
			HttpResponse<String> r = client.send(
					HttpRequest.newBuilder(URI.create(url)).timeout(Duration.ofSeconds(60)).GET().build(),
					HttpResponse.BodyHandlers.ofString(StandardCharsets.UTF_8));
			if (r.statusCode() == 200) return r.body();
			log.warn("Mandi prices: data.gov.in answered {}", r.statusCode());
		} catch (InterruptedException e) {
			Thread.currentThread().interrupt();
		} catch (Exception e) {
			log.warn("Mandi prices: data.gov.in could not be reached ({})", e.getClass().getSimpleName());
		}
		throw new BadRequestException("The government price site did not answer. Try again later or load a price file.");
	}

	/** Keeps the header and the wanted state's lines, in case the site ignores the filter. */
	static String onlyState(String csv, String state) {
		String[] lines = csv.replace("\r\n", "\n").split("\n");
		List<String> header = MandiCsv.split(lines[0].toLowerCase(Locale.ROOT));
		int at = -1;
		for (int i = 0; i < header.size(); i++) if (header.get(i).replace("\uFEFF", "").trim().equals("state")) at = i;
		if (at < 0) return csv;
		StringBuilder out = new StringBuilder(lines[0]);
		for (int i = 1; i < lines.length; i++) {
			List<String> cells = MandiCsv.split(lines[i]);
			if (cells.size() > at && cells.get(at).trim().equalsIgnoreCase(state)) out.append('\n').append(lines[i]);
		}
		return out.toString();
	}

	private static String enc(String s) {
		return URLEncoder.encode(s, StandardCharsets.UTF_8);
	}
}
