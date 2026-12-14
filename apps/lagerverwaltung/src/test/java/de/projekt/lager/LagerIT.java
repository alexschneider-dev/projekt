package de.projekt.lager;

import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.concurrent.Callable;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.Executors;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.jdbc.AutoConfigureTestDatabase;
import org.springframework.boot.test.autoconfigure.orm.jpa.DataJpaTest;
import org.springframework.context.annotation.Import;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotEquals;


@Testcontainers
@Import(Lager.class)
@DataJpaTest(properties = "spring.flyway.default-schema=public")
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.NONE)
@Transactional(propagation = Propagation.NOT_SUPPORTED)
class LagerIT {
    @Container
    static final PostgreSQLContainer<?> db = new PostgreSQLContainer<>("postgres:17-alpine");

    @DynamicPropertySource
    static void datenbank(DynamicPropertyRegistry registry) {
        registry.add("spring.datasource.url", db::getJdbcUrl);
        registry.add("spring.datasource.username", db::getUsername);
        registry.add("spring.datasource.password", db::getPassword);
    }

    @Autowired
    Buchungen buchungen;

    @Autowired
    Lager lager;

    @MockitoBean
    StringRedisTemplate cache;

    @MockitoBean
    ObjectMapper json;

    @Test
    void letzteEinheitWirdGenauEinmalEntnommen() throws Exception {
        Buchung zugang = lager.buchen("TASSE", 1);
        assertEquals(1, buchungen.verarbeitet(zugang.getId()));
        assertEquals(0, buchungen.verarbeitet(zugang.getId()));

        var start = new CountDownLatch(1);
        Callable<Boolean> entnahme = () -> {
            start.await();
            try {
                lager.buchen("TASSE", -1);
                return true;
            } catch (Fehler.Fehlbestand e) {
                return false;
            }
        };

        try (var pool = Executors.newFixedThreadPool(2)) {
            var erste = pool.submit(entnahme);
            var zweite = pool.submit(entnahme);
            start.countDown();
            assertNotEquals(erste.get(), zweite.get());
        }

        assertEquals(0, lager.bestand("TASSE"));
        assertEquals(2, buchungen.count());
    }
}
