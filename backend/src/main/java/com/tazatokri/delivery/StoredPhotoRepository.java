package com.tazatokri.delivery;

import org.springframework.data.jpa.repository.JpaRepository;

public interface StoredPhotoRepository extends JpaRepository<StoredPhoto, String> {
}
