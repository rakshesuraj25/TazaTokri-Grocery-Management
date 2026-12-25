-- Empty test databases and their user, for the tests on a real MySQL (GitHub, or Docker on a PC). Never the live one.
CREATE DATABASE IF NOT EXISTS `tazatokri_phase6a2_test`;
CREATE DATABASE IF NOT EXISTS `tazatokri_phase6a3_test`;
CREATE DATABASE IF NOT EXISTS `tazatokri_phase6a3_restore`;
CREATE USER IF NOT EXISTS 'tazatokri_test'@'%' IDENTIFIED BY 'tazatokri_test_pass';
CREATE USER IF NOT EXISTS 'tazatokri_test'@'localhost' IDENTIFIED BY 'tazatokri_test_pass';
GRANT ALL PRIVILEGES ON `tazatokri_phase6a2_test`.* TO 'tazatokri_test'@'%';
GRANT ALL PRIVILEGES ON `tazatokri_phase6a3_test`.* TO 'tazatokri_test'@'%';
GRANT ALL PRIVILEGES ON `tazatokri_phase6a3_restore`.* TO 'tazatokri_test'@'%';
GRANT ALL PRIVILEGES ON `tazatokri_phase6a2_test`.* TO 'tazatokri_test'@'localhost';
GRANT ALL PRIVILEGES ON `tazatokri_phase6a3_test`.* TO 'tazatokri_test'@'localhost';
GRANT ALL PRIVILEGES ON `tazatokri_phase6a3_restore`.* TO 'tazatokri_test'@'localhost';
FLUSH PRIVILEGES;
