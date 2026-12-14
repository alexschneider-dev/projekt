package de.projekt.lager;

import io.swagger.v3.oas.annotations.enums.SecuritySchemeType;
import io.swagger.v3.oas.annotations.security.SecurityScheme;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.scheduling.annotation.EnableScheduling;


@SpringBootApplication
@EnableScheduling
@SecurityScheme(name = "Lagerzugang", type = SecuritySchemeType.HTTP, scheme = "basic")
public class Lagerverwaltung {
    public static void main(String[] args) {
        SpringApplication.run(Lagerverwaltung.class, args);
    }
}
