package com.tazatokri;

import java.io.IOException;
import java.net.InetSocketAddress;
import java.net.Socket;
import java.util.List;

import org.junit.platform.launcher.LauncherSession;
import org.junit.platform.launcher.LauncherSessionListener;
import org.testcontainers.containers.GenericContainer;
import org.testcontainers.containers.wait.strategy.Wait;
import org.testcontainers.utility.MountableFile;

/**
 * Starts an empty MySQL in Docker for the tests that need a real database, and removes it afterwards:
 * {@code ./mvnw test "-Dmysql.tests=docker"}. GitHub has its own MySQL on the same port, so nothing starts there.
 * JUnit finds this class through META-INF/services.
 */
public class MySqlForTests implements LauncherSessionListener {

	/** The port that every real-MySQL test uses. The live database is never on it. */
	private static final int PORT = 3307;

	private GenericContainer<?> mysql;

	@Override
	public void launcherSessionOpened(LauncherSession session) {
		if (!"docker".equals(System.getProperty("mysql.tests")) || somethingListens()) {
			return;
		}
		mysql = new GenericContainer<>("mysql:8.4")
				// Without a real password: this server is empty, reachable only from this PC, and gone after the tests.
				.withEnv("MYSQL_ALLOW_EMPTY_PASSWORD", "yes")
				.withCopyFileToContainer(MountableFile.forClasspathResource("mysql/test-databases.sql"),
						"/docker-entrypoint-initdb.d/test-databases.sql")
				// The first start only creates the databases and has no port; the second one is the real one.
				.waitingFor(Wait.forLogMessage(".*ready for connections.*port: 3306\\s.*", 1));
		mysql.setPortBindings(List.of("127.0.0.1:" + PORT + ":3306"));
		mysql.start();
	}

	@Override
	public void launcherSessionClosed(LauncherSession session) {
		if (mysql != null) {
			mysql.stop();
		}
	}

	private static boolean somethingListens() {
		try (Socket socket = new Socket()) {
			socket.connect(new InetSocketAddress("localhost", PORT), 500);
			return true;
		}
		catch (IOException nothingThere) {
			return false;
		}
	}
}
