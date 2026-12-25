package com.tazatokri.assistant;

import java.util.List;
import java.util.Map;

import tools.jackson.databind.JsonNode;

/** The language model behind the assistant (Gemini in the app, a fake in tests). */
public interface AssistantModel {

	boolean isConfigured();

	/** The models to use, main one first, then the backup. Each has its own free limit at Google. */
	List<String> names();

	/** Sends one Gemini generateContent request body to the named model and returns the raw response. */
	JsonNode generate(String name, Map<String, Object> request);

	/** One vector per text, for searching by meaning. */
	List<float[]> embed(List<String> texts);
}
