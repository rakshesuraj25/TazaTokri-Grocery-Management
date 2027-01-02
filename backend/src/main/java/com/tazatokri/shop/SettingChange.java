package com.tazatokri.shop;

import java.time.LocalDateTime;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

/** One setting that somebody changed. Rows are only ever added. */
@Entity
@Table(name = "setting_changes")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class SettingChange {

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Long id;

	@Column(name = "changed_at", nullable = false)
	private LocalDateTime changedAt;

	@Column(name = "changed_by")
	private Long changedBy;

	@Column(nullable = false, length = 40)
	private String setting;

	@Column(name = "old_value", nullable = false, length = 60)
	private String oldValue;

	@Column(name = "new_value", nullable = false, length = 60)
	private String newValue;

	SettingChange(LocalDateTime changedAt, Long changedBy, String setting, String oldValue, String newValue) {
		this.changedAt = changedAt;
		this.changedBy = changedBy;
		this.setting = setting;
		this.oldValue = oldValue;
		this.newValue = newValue;
	}
}
