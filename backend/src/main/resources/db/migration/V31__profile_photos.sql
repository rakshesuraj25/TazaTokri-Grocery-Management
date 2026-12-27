-- A small photo of a person for their own profile. Their browser has already cut it out and made it small. It is kept here
-- because the server's own disk is emptied at every start, and apart from users so that a login never has to load it.
CREATE TABLE profile_photos (
  user_id BIGINT NOT NULL,
  image BLOB NOT NULL,
  updated_at DATETIME(6) NOT NULL,
  PRIMARY KEY (user_id),
  CONSTRAINT fk_profile_photos_user FOREIGN KEY (user_id) REFERENCES users (id)
);
