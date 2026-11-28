(function (root, factory) {
	'use strict';
	var api = factory();
	if (typeof module === 'object' && module.exports) {
		module.exports = api;
	}
	root.LmStudioOcr = api;
}(typeof globalThis !== 'undefined' ? globalThis : this, function () {
	'use strict';

	var DEFAULTS = {
		baseUrl: 'http://127.0.0.1:1234/v1',
		model: '',
		prompt: 'Perform OCR on the attached image. Transcribe all visible text exactly, preserving reading order, line breaks, punctuation, and the original languages. Expected OCR language: {language}. If the expected language is Auto-Detect, identify English or Simplified Chinese automatically. Return only the transcription as clean GitHub-flavored Markdown, without commentary or enclosing code fences. Use paragraphs, bold, italic, and GFM pipe tables when they match the image structure. Do not invent text. If no text is visible, return an empty response.',
		apiKey: '',
		maxTokens: 4096,
		timeout: 300000
	};

	var LANGUAGE_NAMES = {
		auto: 'Auto-Detect',
		eng: 'English',
		chs: 'Chinese Simplified'
	};

	function normalizeBaseUrl(value) {
		var baseUrl = String(value || DEFAULTS.baseUrl).trim().replace(/\/+$/, '');
		baseUrl = baseUrl.replace(/\/(chat\/completions|models)$/i, '');
		var parsed;
		try {
			parsed = new URL(baseUrl);
		} catch (err) {
			throw new Error('Enter a valid LM Studio base URL, for example ' + DEFAULTS.baseUrl + '.');
		}
		if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
			throw new Error('The LM Studio URL must use HTTP or HTTPS.');
		}
		return baseUrl;
	}

	function buildEndpoint(baseUrl, path) {
		return normalizeBaseUrl(baseUrl) + '/' + path;
	}

	function buildPrompt(template, language) {
		var languageName = LANGUAGE_NAMES[String(language || 'auto').toLowerCase()] || language || LANGUAGE_NAMES.auto;
		var prompt = String(template || DEFAULTS.prompt).trim() || DEFAULTS.prompt;
		return prompt.split('{language}').join(languageName);
	}

	function validateImageDataUrl(imageDataUrl) {
		if (typeof imageDataUrl !== 'string' || !/^data:image\/[a-z0-9.+-]+;base64,[a-z0-9+/=\s]+$/i.test(imageDataUrl)) {
			throw new Error('LM Studio OCR requires a Base64 image data URL.');
		}
	}

	function buildRequest(settings, imageDataUrl, language) {
		settings = settings || {};
		var model = String(settings.model || '').trim();
		if (!model) {
			throw new Error('Select or enter a vision-capable LM Studio model in Copyfish options.');
		}
		validateImageDataUrl(imageDataUrl);
		var maxTokens = Number(settings.maxTokens || DEFAULTS.maxTokens);
		if (!Number.isFinite(maxTokens) || maxTokens < 1) {
			throw new Error('LM Studio max tokens must be a positive number.');
		}
		var headers = { 'Content-Type': 'application/json' };
		if (settings.apiKey) {
			headers.Authorization = 'Bearer ' + settings.apiKey;
		}
		return {
			url: buildEndpoint(settings.baseUrl, 'chat/completions'),
			headers: headers,
			body: {
				model: model,
				messages: [{
					role: 'user',
					content: [
						{ type: 'text', text: buildPrompt(settings.prompt, language) },
						{ type: 'image_url', image_url: { url: imageDataUrl } }
					]
				}],
				max_tokens: Math.floor(maxTokens),
				stream: false
			}
		};
	}

	function extractText(payload) {
		var message = payload && payload.choices && payload.choices[0] && payload.choices[0].message;
		if (!message) {
			throw new Error('LM Studio returned no chat completion message. Make sure the selected model supports image input.');
		}
		var content = message.content;
		if (Array.isArray(content)) {
			content = content.map(function (part) {
				return typeof part === 'string' ? part : (part && part.text) || '';
			}).join('');
		}
		if (typeof content !== 'string') {
			throw new Error('LM Studio returned no text. Make sure the selected model supports image input and OCR prompting.');
		}
		var text = content.trim();
		var fenced = text.match(/^```(?:markdown|md|text)?\s*\r?\n([\s\S]*?)\r?\n```$/i);
		return (fenced ? fenced[1] : text).trim();
	}

	async function requestJson(url, options, timeout, fetchImpl) {
		var controller = new AbortController();
		var timedOut = false;
		var timer = setTimeout(function () {
			timedOut = true;
			controller.abort();
		}, timeout);
		var response;
		var raw;
		try {
			response = await fetchImpl(url, Object.assign({}, options, { signal: controller.signal }));
			raw = await response.text();
		} catch (err) {
			if (timedOut) {
				throw new Error('LM Studio did not respond within ' + Math.round(timeout / 1000) + ' seconds. The model may still be loading.');
			}
			throw new Error('Cannot connect to LM Studio at ' + url + '. Start the LM Studio local server and check the URL. ' + (err.message || err));
		} finally {
			clearTimeout(timer);
		}

		var payload = null;
		if (raw) {
			try {
				payload = JSON.parse(raw);
			} catch (err) {
				if (response.ok) {
					throw new Error('LM Studio returned invalid JSON.');
				}
			}
		}
		if (!response.ok) {
			var apiError = payload && payload.error;
			var detail = (apiError && (apiError.message || apiError)) || (payload && payload.message) || raw || response.statusText;
			throw new Error('LM Studio request failed (HTTP ' + response.status + '): ' + detail);
		}
		return payload || {};
	}

	async function listModels(settings, fetchImpl) {
		settings = settings || {};
		fetchImpl = fetchImpl || globalThis.fetch;
		var headers = {};
		if (settings.apiKey) {
			headers.Authorization = 'Bearer ' + settings.apiKey;
		}
		var payload = await requestJson(buildEndpoint(settings.baseUrl, 'models'), {
			method: 'GET',
			headers: headers
		}, 15000, fetchImpl);
		if (!payload || !Array.isArray(payload.data)) {
			throw new Error('LM Studio returned an invalid model list.');
		}
		return payload.data.map(function (model) {
			return model && model.id;
		}).filter(Boolean);
	}

	async function recognize(settings, imageDataUrl, language, fetchImpl) {
		fetchImpl = fetchImpl || globalThis.fetch;
		var request = buildRequest(settings, imageDataUrl, language);
		var timeout = Number(settings.timeout || DEFAULTS.timeout);
		var payload = await requestJson(request.url, {
			method: 'POST',
			headers: request.headers,
			body: JSON.stringify(request.body)
		}, timeout, fetchImpl);
		return extractText(payload);
	}

	return {
		DEFAULTS: DEFAULTS,
		normalizeBaseUrl: normalizeBaseUrl,
		buildEndpoint: buildEndpoint,
		buildPrompt: buildPrompt,
		buildRequest: buildRequest,
		extractText: extractText,
		listModels: listModels,
		recognize: recognize
	};
}));
