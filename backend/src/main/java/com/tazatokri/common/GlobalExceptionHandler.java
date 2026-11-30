package com.tazatokri.common;

import java.util.LinkedHashMap;
import java.util.Map;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.slf4j.MDC;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.AuthenticationException;
import org.springframework.web.HttpRequestMethodNotSupportedException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.MissingServletRequestParameterException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;
import org.springframework.web.servlet.resource.NoResourceFoundException;

import jakarta.servlet.http.HttpServletRequest;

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
		return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(baseBody(ex.getMessage()));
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

	@ExceptionHandler(Exception.class)
	public ResponseEntity<Map<String, Object>> handleGenericException(Exception ex, HttpServletRequest req) {
		log.error("Unhandled exception on {}: {}", req != null ? req.getRequestURI() : "/api", ex.getMessage(), ex);
		if (sentryReporter != null) {
			sentryReporter.captureException("INTERNAL_SERVER_ERROR", req != null ? req.getRequestURI() : "/api", ex);
		}
		return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
				.body(baseBody("An unexpected server error occurred. Please try again later."));
	}
}
