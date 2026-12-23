package com.tazatokri.assistant;

import java.util.Map;

import tools.jackson.databind.JsonNode;

/** The language model behind the assistant (Gemini in the app, a fake in tests). */
public interface AssistantModel {

	boolean isConfigured();

	/** Sends one Gemini generateContent request body and returns the raw response. */
	JsonNode generate(Map<String, Object> request);
}
