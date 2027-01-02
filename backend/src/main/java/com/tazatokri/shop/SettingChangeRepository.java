package com.tazatokri.shop;

import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;

public interface SettingChangeRepository extends JpaRepository<SettingChange, Long> {

	List<SettingChange> findTop50ByOrderByChangedAtDescIdDesc();
}
