package com.tazatokri;

import static org.junit.jupiter.api.Assertions.assertArrayEquals;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.io.IOException;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

import com.sun.net.httpserver.HttpServer;
import com.tazatokri.common.BadRequestException;
import com.tazatokri.common.ResourceNotFoundException;
import com.tazatokri.delivery.ProofStorageProvider;

/** Exercises the real S3 client against a minimal in-memory S3-style HTTP server. */
class ProofObjectStorageTests {

    private static final byte[] PNG = { (byte) 0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 1, 2, 3, 4 };

    private final Map<String, byte[]> objects = new ConcurrentHashMap<>();
    private volatile int forcedStatus;
    private HttpServer server;

    @TempDir
    Path disk;

    @BeforeEach
    void startServer() throws IOException {
        server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        server.createContext("/", exchange -> {
            String path = exchange.getRequestURI().getPath();
            byte[] body = exchange.getRequestBody().readAllBytes();
            byte[] reply = new byte[0];
            int status = 200;
            if (forcedStatus != 0) {
                status = forcedStatus;
            } else if ("PUT".equals(exchange.getRequestMethod())) {
                objects.put(path, body);
                exchange.getResponseHeaders().add("ETag", "\"x\"");
            } else if (objects.containsKey(path)) {
                reply = objects.get(path);
            } else {
                status = 404;
                reply = "<Error><Code>NoSuchKey</Code></Error>".getBytes(StandardCharsets.UTF_8);
            }
            exchange.sendResponseHeaders(status, reply.length == 0 ? -1 : reply.length);
            exchange.getResponseBody().write(reply);
            exchange.close();
        });
        server.start();
    }

    @AfterEach
    void stopServer() {
        server.stop(0);
    }

    private ProofStorageProvider s3() {
        return new ProofStorageProvider("R2", disk.toString(), 1024, "proofs",
                "http://127.0.0.1:" + server.getAddress().getPort(), "auto", "test-key", "test-secret");
    }

    @Test
    void photoIsStoredInTheBucketAndSurvivesANewServer() {
        var stored = s3().storeProofImage(PNG);

        assertEquals("S3", stored.storageProvider());
        assertArrayEquals(PNG, objects.get("/proofs/" + stored.storageKey()), "uploaded bytes must be unmodified");
        assertTrue(!Files.exists(disk.resolve(stored.storageKey())), "nothing is left on local disk");
        assertArrayEquals(PNG, s3().loadProofImage(stored.storageKey()));
    }

    @Test
    void photosSavedOnDiskBeforeTheSwitchStillLoad() {
        var old = new ProofStorageProvider("LOCAL", disk.toString(), 1024, "", "").storeProofImage(PNG);

        assertArrayEquals(PNG, s3().loadProofImage(old.storageKey()));
        assertThrows(ResourceNotFoundException.class, () -> s3().loadProofImage("pod/missing.png"));
    }

    @Test
    void storageFailureIsReportedAndNotSavedElsewhere() {
        forcedStatus = 403;

        assertThrows(BadRequestException.class, () -> s3().storeProofImage(PNG));
        assertTrue(!Files.exists(disk.resolve("pod")));
    }

    @Test
    void incompleteOrMistypedConfigurationStopsStartup() {
        assertThrows(IllegalStateException.class, () -> new ProofStorageProvider(
                "R2", disk.toString(), 1024, "proofs", "", "auto", "", ""));
        assertThrows(IllegalStateException.class, () -> new ProofStorageProvider(
                "S33", disk.toString(), 1024, "proofs", ""));
    }
}
