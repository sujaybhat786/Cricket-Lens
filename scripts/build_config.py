"""Which archive matches get a page on the site. One place, used by every script."""
SINCE_INTL = "2026-10-01"   # full-member internationals, men and women
SINCE_IPL = "2026-01-01"    # the whole 2026 season


def included(m):
    return m["dates"][0] >= (SINCE_IPL if m["league"] == "ipl" else SINCE_INTL)


# Wikidata has no English label for these; names checked by hand.
NAMES = {"e62dd25d": "Kagiso Rabada", "60aa2db3": "Lhuan-dre Pretorius", "13fc5c6d": "Digvesh Rathi", "5ffc0565": "Vipraj Nigam"}

VENUES = {"Andhra Cricket Association-Visakhapatnam District Cricket Association Stadium": "ACA-VDCA Stadium"}
