package de.projekt.lager;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.web.SecurityFilterChain;

import static org.springframework.security.config.Customizer.withDefaults;


@Configuration
class Zugriff {
    @Bean
    SecurityFilterChain filterkette(HttpSecurity http) throws Exception {
        return http
            .sessionManagement(config -> config.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
            .csrf(config -> config.ignoringRequestMatchers("/api/**"))
            .authorizeHttpRequests(regeln -> regeln
                .requestMatchers("/docs", "/swagger-ui/**", "/openapi/**", "/actuator/health").permitAll()
                .anyRequest().authenticated())
            .httpBasic(withDefaults())
            .build();
    }
}
