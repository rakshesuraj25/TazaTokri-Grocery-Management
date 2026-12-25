package com.tazatokri.push;

import java.time.LocalDateTime;

import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/** One phone or computer that switched alerts on. */
@Entity
@Table(name = "push_subscriptions")
@Getter
@Setter
@NoArgsConstructor
public class PushSubscription {

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Long id;

	@Column(nullable = false)
	private Long userId;

	@Column(nullable = false, length = 64)
	@JdbcTypeCode(SqlTypes.CHAR)
	private String endpointHash;

	/** The address at Google, Mozilla, Apple or Microsoft that passes the alert on to this phone. */
	@Column(nullable = false, length = 1000)
	private String endpoint;

	@Column(name = "p256dh", nullable = false, length = 120)
	private String phoneKey;

	@Column(nullable = false, length = 40)
	private String authSecret;

	@Column(nullable = false, length = 2)
	private String language;

	/** True: new orders for the shop. False: news about this customer's own orders. */
	@Column(nullable = false)
	private boolean forShop;

	@Column(nullable = false)
	private LocalDateTime createdAt;
}
