package com.tazatokri.chef;

import java.io.IOException;
import java.io.InputStream;
import java.math.BigDecimal;
import java.util.List;
import java.util.Map;

import org.springframework.stereotype.Component;

import com.tazatokri.common.ResourceNotFoundException;

import tools.jackson.databind.ObjectMapper;

/**
 * Our own recipes for the dishes of the shop, in three languages and for four people. They are always there, also when
 * Google does not answer, and they are what the AI must stay with.
 */
@Component
public class RecipeBook {

	/** A text in the three languages of the shop. */
	public record Words(String en, String mr, String hi) {
		public String in(String lang) {
			return switch (lang) {
				case "mr" -> mr;
				case "hi" -> hi;
				default -> en;
			};
		}
	}

	/** Something from the kitchen. No amount means "to taste". */
	public record Home(String item, BigDecimal amount, String unit) {}

	public record Step(int minutes, String en, String mr, String hi) {
		public String in(String lang) {
			return new Words(en, mr, hi).in(lang);
		}
	}

	/** {@code with} is what goes with it on the plate: sides, or other dishes of this book. */
	public record Recipe(String name, List<Home> home, List<Step> steps, Words tip, List<String> with) {}

	private record Book(String about, Map<String, Words> pantry, Map<String, Words> sides, Map<String, Recipe> recipes) {}

	private final Book book;

	public RecipeBook(ObjectMapper json) {
		try (InputStream in = RecipeBook.class.getResourceAsStream("/chef/recipe-book.json")) {
			this.book = json.readValue(in, Book.class);
		} catch (IOException e) {
			throw new IllegalStateException("The recipe book could not be read", e);
		}
	}

	public Recipe recipe(String dish) {
		Recipe recipe = book.recipes().get(dish);
		if (recipe == null) throw new ResourceNotFoundException("There is no recipe for this dish.");
		return recipe;
	}

	public Map<String, Recipe> recipes() {
		return book.recipes();
	}

	public Map<String, Words> pantry() {
		return book.pantry();
	}

	/** What people have beside a dish that is not a dish of ours: chapati, rice, curd ... */
	public Map<String, Words> sides() {
		return book.sides();
	}
}
