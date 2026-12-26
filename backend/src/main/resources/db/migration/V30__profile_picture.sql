-- The picture a person chose for their profile: the name of one of our own vegetable photos, never an uploaded photo.
ALTER TABLE users
  ADD COLUMN avatar VARCHAR(40) NULL;
