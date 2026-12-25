package com.tazatokri.shop;

import java.time.LocalDateTime;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.Setter;

/** What customers see on the contact and policy pages (single row, filled in by the owner). */
@Entity
@Table(name = "shop_contact")
@Getter
@Setter
public class ShopContact {

	public static final long SINGLETON_ID = 1L;

	@Id
	private Long id = SINGLETON_ID;

	@Column(length = 150)
	private String legalName;

	@Column(length = 300)
	private String address;

	@Column(length = 15)
	private String phone;

	@Column(length = 15)
	private String whatsapp;

	@Column(length = 150)
	private String email;

	@Column(length = 100)
	private String complaintsName;

	@Column(nullable = false)
	private LocalDateTime updatedAt;
}
