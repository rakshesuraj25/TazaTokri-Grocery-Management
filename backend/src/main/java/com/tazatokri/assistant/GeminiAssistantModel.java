package com.tazatokri.assistant;

import java.util.Map;

import org.springframework.stereotype.Component;

import com.tazatokri.ai.GeminiProvider;

import tools.jackson.databind.JsonNode;

@Component
public class GeminiAssistantModel implements AssistantModel {

	private final GeminiProvider gemini;

	public GeminiAssistantModel(GeminiProvider gemini) {
		this.gemini = gemini;
	}

	@Override
	public boolean isConfigured() {
		return gemini.isConfigured();
	}

	@Override
	public JsonNode generate(Map<String, Object> request) {
		return gemini.generateRaw(request);
	}
}
