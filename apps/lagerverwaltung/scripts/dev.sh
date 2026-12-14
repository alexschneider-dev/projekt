#!/usr/bin/env bash
set -eu
stand() {
  find src/main -type f -printf '%p %T@\n' | sort | sha256sum
}

while true; do
  vorher=$(stand)
  setsid mvn -B -ntp spring-boot:run &
  pid=$!
  trap 'kill -- "-$pid" 2>/dev/null || true; exit' TERM INT
  while [[ "$(stand)" == "$vorher" ]]; do
    sleep 2
  done

  # Maven und die von Spring Boot gestartete JVM gemeinsam beenden.
  kill -- "-$pid" 2>/dev/null || true
  wait "$pid" || true
done
