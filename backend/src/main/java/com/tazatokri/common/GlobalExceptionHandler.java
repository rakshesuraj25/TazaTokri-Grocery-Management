package com.tazatokri.common;

import java.io.IOException;
import java.util.LinkedHashMap;
import java.util.Locale;
import java.util.Map;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.slf4j.MDC;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.AuthenticationException;
import org.springframework.web.HttpRequestMethodNotSupportedException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.MissingServletRequestParameterException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.context.request.async.AsyncRequestNotUsableException;
import org.springframework.web.context.request.async.AsyncRequestTimeoutException;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;
import org.springframework.web.multipart.MaxUploadSizeExceededException;
import org.springframework.web.servlet.resource.NoResourceFoundException;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;

@RestControllerAdvice
public class GlobalExceptionHandler {

	private static final Logger log = LoggerFactory.getLogger(GlobalExceptionHandler.class);

	private final SentryErrorReporter sentryReporter;

	public GlobalExceptionHandler() {
		this(null);
	}

	@Autowired
	public GlobalExceptionHandler(SentryErrorReporter sentryReporter) {
		this.sentryReporter = sentryReporter;
	}

	private Map<String, Object> baseBody(String message) {
		Map<String, Object> body = new LinkedHashMap<>();
		body.put("message", LogScrubber.scrub(message));
		String corrId = MDC.get(CorrelationIdFilter.MDC_CORRELATION_ID);
		if (corrId != null) {
			body.put("correlationId", corrId);
		}
		return body;
	}

	@ExceptionHandler(MethodArgumentNotValidException.class)
	public ResponseEntity<Map<String, Object>> handleValidation(MethodArgumentNotValidException ex) {
		Map<String, String> fieldErrors = new LinkedHashMap<>();
		ex.getBindingResult().getFieldErrors().forEach(e -> fieldErrors.put(e.getField(), e.getDefaultMessage()));

		Map<String, Object> body = baseBody("Validation failed");
		body.put("errors", fieldErrors);
		return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(body);
	}

	@ExceptionHandler(DuplicateResourceException.class)
	public ResponseEntity<Map<String, Object>> handleDuplicate(DuplicateResourceException ex) {
		return ResponseEntity.status(HttpStatus.CONFLICT).body(baseBody(ex.getMessage()));
	}

	@ExceptionHandler(org.springframework.http.converter.HttpMessageNotReadableException.class)
	public ResponseEntity<Map<String, Object>> handleUnreadable(
			org.springframework.http.converter.HttpMessageNotReadableException ex) {
		return ResponseEntity.status(HttpStatus.BAD_REQUEST)
				.body(baseBody("Malformed JSON or invalid value (check roles: OWNER, STAFF, DELIVERY, CUSTOMER)"));
	}

	@ExceptionHandler(org.springframework.dao.DataIntegrityViolationException.class)
	public ResponseEntity<Map<String, Object>> handleIntegrity(
			org.springframework.dao.DataIntegrityViolationException ex) {
		return ResponseEntity.status(HttpStatus.CONFLICT)
				.body(baseBody("Data conflicts with existing records"));
	}

	@ExceptionHandler(InvalidCredentialsException.class)
	public ResponseEntity<Map<String, Object>> handleInvalidCredentials(InvalidCredentialsException ex) {
		return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(baseBody(ex.getMessage()));
	}

	@ExceptionHandler(ResourceNotFoundException.class)
	public ResponseEntity<Map<String, Object>> handleNotFound(ResourceNotFoundException ex) {
		return ResponseEntity.status(HttpStatus.NOT_FOUND).body(baseBody(ex.getMessage()));
	}

	@ExceptionHandler(BadRequestException.class)
	public ResponseEntity<Map<String, Object>> handleBadRequest(BadRequestException ex) {
		Map<String, Object> body = baseBody(ex.getMessage());
		if (ex.getCode() != null) {
			body.put("code", ex.getCode());
		}
		return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(body);
	}

	@ExceptionHandler(InsufficientStockException.class)
	public ResponseEntity<Map<String, Object>> handleInsufficientStock(InsufficientStockException ex) {
		return ResponseEntity.status(HttpStatus.CONFLICT).body(baseBody(ex.getMessage()));
	}

	@ExceptionHandler(InvalidOrderStateException.class)
	public ResponseEntity<Map<String, Object>> handleInvalidState(InvalidOrderStateException ex) {
		return ResponseEntity.status(HttpStatus.CONFLICT).body(baseBody(ex.getMessage()));
	}

	@ExceptionHandler(PaymentGatewayException.class)
	public ResponseEntity<Map<String, Object>> handleGateway(PaymentGatewayException ex, HttpServletRequest req) {
		if (sentryReporter != null) {
			sentryReporter.captureException("PAYMENT_GATEWAY_ERROR", req != null ? req.getRequestURI() : "/api/payments", ex);
		}
		return ResponseEntity.status(HttpStatus.BAD_GATEWAY)
				.body(baseBody("Payment provider error. Please try again"));
	}

	@ExceptionHandler(AccessDeniedException.class)
	public ResponseEntity<Map<String, Object>> handleAccessDenied(AccessDeniedException ex) {
		return ResponseEntity.status(HttpStatus.FORBIDDEN)
				.body(baseBody("Access denied"));
	}

	@ExceptionHandler(AuthenticationException.class)
	public ResponseEntity<Map<String, Object>> handleAuthentication(AuthenticationException ex) {
		return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
				.body(baseBody("Authentication required"));
	}

	@ExceptionHandler(MissingServletRequestParameterException.class)
	public ResponseEntity<Map<String, Object>> handleMissingParam(MissingServletRequestParameterException ex) {
		return ResponseEntity.status(HttpStatus.BAD_REQUEST)
				.body(baseBody("Missing required parameter: " + ex.getParameterName()));
	}

	@ExceptionHandler(MaxUploadSizeExceededException.class)
	public ResponseEntity<Map<String, Object>> handleTooBigUpload(MaxUploadSizeExceededException ex) {
		return ResponseEntity.status(HttpStatus.CONTENT_TOO_LARGE)
				.body(baseBody("This photo is too big. Please choose a smaller one."));
	}

	@ExceptionHandler(MethodArgumentTypeMismatchException.class)
	public ResponseEntity<Map<String, Object>> handleTypeMismatch(MethodArgumentTypeMismatchException ex) {
		return ResponseEntity.status(HttpStatus.BAD_REQUEST)
				.body(baseBody("Invalid value for parameter: " + ex.getName()));
	}

	@ExceptionHandler(HttpRequestMethodNotSupportedException.class)
	public ResponseEntity<Map<String, Object>> handleMethodNotSupported(HttpRequestMethodNotSupportedException ex) {
		return ResponseEntity.status(HttpStatus.METHOD_NOT_ALLOWED)
				.body(baseBody("Method not allowed"));
	}

	@ExceptionHandler(NoResourceFoundException.class)
	public ResponseEntity<Map<String, Object>> handleNoResource(NoResourceFoundException ex) {
		return ResponseEntity.status(HttpStatus.NOT_FOUND)
				.body(baseBody("Resource not found"));
	}

	@ExceptionHandler(AsyncRequestNotUsableException.class)
	public ResponseEntity<Void> handleAsyncNotUsable(AsyncRequestNotUsableException ex, HttpServletRequest req) {
		log.debug("Async client disconnected on {}: {}",
				req != null ? req.getRequestURI() : "/api", ex.getMessage());
		return null;
	}

	@ExceptionHandler(AsyncRequestTimeoutException.class)
	public ResponseEntity<Map<String, Object>> handleAsyncTimeout(
			AsyncRequestTimeoutException ex, HttpServletRequest req, HttpServletResponse res) {
		if (isCommittedOrSse(res)) {
			log.debug("Async stream timed out on {}: {}",
					req != null ? req.getRequestURI() : "/api", ex.getMessage());
			return null;
		}
		return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE)
				.body(baseBody("Request timed out"));
	}

	public ResponseEntity<Map<String, Object>> handleGenericException(Exception ex, HttpServletRequest req) {
		return handleGenericException(ex, req, null);
	}

	@ExceptionHandler(Exception.class)
	public ResponseEntity<Map<String, Object>> handleGenericException(
			Exception ex, HttpServletRequest req, HttpServletResponse res) {
		String uri = req != null ? req.getRequestURI() : "/api";
		if (isCommittedOrSse(res)) {
			if (hasIoCause(ex)) {
				log.debug("Ignoring client disconnect on committed/SSE response {}: {}", uri, ex.getMessage());
			} else {
				log.warn("Unhandled exception on committed/SSE response {}: {}", uri, ex.getMessage());
			}
			return null;
		}
		log.error("Unhandled exception on {}: {}", uri, ex.getMessage(), ex);
		if (sentryReporter != null) {
			sentryReporter.captureException("INTERNAL_SERVER_ERROR", uri, ex);
		}
		return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
				.body(baseBody("An unexpected server error occurred. Please try again later."));
	}

	private static boolean isCommittedOrSse(HttpServletResponse res) {
		if (res == null) {
			return false;
		}
		if (res.isCommitted()) {
			return true;
		}
		String contentType = res.getContentType();
		return contentType != null
				&& contentType.toLowerCase(Locale.ROOT).contains(MediaType.TEXT_EVENT_STREAM_VALUE);
	}

	private static boolean hasIoCause(Throwable ex) {
		Throwable cur = ex;
		while (cur != null) {
			if (cur instanceof IOException) {
				return true;
			}
			cur = cur.getCause();
		}
		return false;
	}
}
