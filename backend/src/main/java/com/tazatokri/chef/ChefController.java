package com.tazatokri.chef;

import java.util.concurrent.CompletableFuture;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** TazaTokri Chef: how to cook a dish and what to serve with it. For everybody, like the shop itself. */
@RestController
public class ChefController {

	private final ChefService chef;

	public ChefController(ChefService chef) {
		this.chef = chef;
	}

	/** Our own recipe, at once. */
	@GetMapping("/api/public/chef/{dish}")
	public ChefService.Page page(@PathVariable String dish, @RequestParam(defaultValue = "en") String lang) {
		return chef.page(dish, lang);
	}

	/**
	 * The recipe that the AI writes for this cook. The choices come from lists in the app; there is no place for a text
	 * of the customer. Gives our own recipe when the AI is off, busy or too slow.
	 */
	@GetMapping("/api/public/chef/{dish}/for-you")
	public CompletableFuture<ChefService.Recipe> forYou(@PathVariable String dish,
			@RequestParam(defaultValue = "en") String lang,
			@RequestParam(defaultValue = "4") int people,
			@RequestParam(defaultValue = "MEDIUM") ChefService.Spice spice,
			@RequestParam(defaultValue = "false") boolean plain,
			@RequestParam(defaultValue = "false") boolean quick) {
		return chef.forYou(new ChefService.Wish(dish, lang, people, spice, plain, quick));
	}
}
