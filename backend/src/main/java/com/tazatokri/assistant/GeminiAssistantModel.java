package com.tazatokri.assistant;

import java.util.List;
import java.util.Map;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import com.tazatokri.ai.GeminiProvider;

import tools.jackson.databind.JsonNode;

@Component
public class GeminiAssistantModel implements AssistantModel {

	private final GeminiProvider gemini;
	private final List<String> names;
	private final String embeddingModel;

	public GeminiAssistantModel(GeminiProvider gemini,
			@Value("${app.assistant.model:gemini-3.5-flash-lite}") String mainModel,
			@Value("${app.assistant.embedding-model:gemini-embedding-2}") String embeddingModel) {
		this.embeddingModel = embeddingModel;
		this.gemini = gemini;
		String backup = gemini.getModel();
		String main = mainModel == null || mainModel.isBlank() ? backup : mainModel.trim();
		this.names = main.equals(backup) ? List.of(main) : List.of(main, backup);
	}

	@Override
	public boolean isConfigured() {
		return gemini.isConfigured();
	}

	@Override
	public List<String> names() {
		return names;
	}

	@Override
	public JsonNode generate(String name, Map<String, Object> request) {
		return gemini.generateRaw(name, request);
	}

	@Override
	public List<float[]> embed(List<String> texts) {
		return gemini.embed(embeddingModel, texts);
	}
}
