"""Gemeinsame Scan-Regeln für laufende Dienste und geplante Observability-Images."""

BLOCKING_SERVICES = {
    "projekt_nextjs",
    "projekt_marketplace",
    "projekt_marketplace-websocket",
    "projekt_nginx",
    "projekt_stellensuche-nginx",
    "projekt_marketplace-nginx",
    "projekt_stellensuche-haproxy",
    "projekt_marketplace-haproxy",
    "projekt-edge_edge",
}


def image_matrix(services):
    grouped = {}
    for service, image in sorted(services.items()):
        grouped.setdefault(image, []).append(service)
    return {
        "include": [
            {
                "image": image,
                "services": ", ".join(names),
                # Gemeinsam genutzte Images bleiben bei mindestens einem strengen Dienst blockierend.
                "report_only": not any(name in BLOCKING_SERVICES for name in names),
            }
            for image, names in grouped.items()
        ]
    }
