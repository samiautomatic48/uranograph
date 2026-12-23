# Data credits and licences

This site reports public data. Each file under `data/` carries its sources in the page's "Sources and method" section.

- `data/reactors.json`: compiled from IAEA PRIS and World Nuclear Association public pages. Coordinates derive from
  GeoNuclearData, which is published under the Open Database License (ODbL) 1.0. This file is offered under the same
  licence: https://opendatacommons.org/licenses/odbl/1-0/
- `data/production_by_country.json` and the Red Book ranges in `data/outlook.json`: OECD-NEA and IAEA,
  "Uranium: Resources, Production and Demand", CC BY 4.0. The latest year is the sum of the mines listed on this site.
- `data/production_history.json`, and the chart and table drawn from it on `/mines/`: openly licensed figures only.
  - The world to 2006, and Australia, Canada, Kazakhstan and Namibia to 2006: NEA (2026), Sixty Years of Uranium
    Resources, Production and Demand in Perspective: The Red Book Retrospective, OECD Publishing, Paris,
    https://doi.org/10.82155/3378-zd09, CC BY 4.0, read from its charts. This is an adaptation of an original work by the
    OECD. The opinions expressed and arguments employed in this adaptation should not be reported as representing the
    official views of the OECD or of its Member countries.
  - The United States to 2006: US Energy Information Administration, Monthly Energy Review, Table 8.2, and Domestic
    Uranium Production Report 2007; US Department of Energy, GJO-100, for 1947 and 1948. Public domain.
  - Other countries to 2006: US Geological Survey and US Bureau of Mines, Minerals Yearbook. China and Poland in the
    1950s: US Central Intelligence Agency, National Intelligence Estimate 11-2-61. Public domain. Converted to tonnes of
    uranium.
  - From 2007: as `data/production_by_country.json`.
- US tables in `data/outlook.json` and the `eia` series in `data/prices.json`: US Energy Information Administration,
  public domain.
- The `imf` series in `data/prices.json`: International Monetary Fund, Primary Commodity Price System. Non-commercial
  use with attribution.
- `data/mines.json`, `data/companies.json`, `data/filings.json`: compiled from company reports and regulatory filings.
- `data/contracting.json`: the US rows are from the US Energy Information Administration, public domain. The EU rows,
  and `eu_inventories` in `data/outlook.json`, are from the Euratom Supply Agency: reproduction authorised with
  acknowledgement.
- `wna_2040` in `data/outlook.json`: three figures quoted from the World Nuclear Association.
- `data/country_requirements.json`: world totals quoted from the World Nuclear Association.
- `data/secondary_supply.json`: OECD-NEA and IAEA, as above, CC BY 4.0.
- `data/build_times.json`, `data/film.json`: worked out from the reactor file, so the ODbL applies.
- `data/atlas.json`: a compact copy of the reactor, mine and country files, so the ODbL applies to its reactor part and
  CC BY 4.0 to national mine output.
- `data/owners.json`: worked out from `data/mines.json`.
- `data/fuel_cycle_plants.json`: compiled for this site, with a source for every plant (Euratom Supply Agency,
  regulators, operators, OECD-NEA, International Panel on Fissile Materials, and World Nuclear Association figures cited
  one by one).
- `data/words.json`: definitions written for this site, with their sources.
- `data/mining_costs.json`, `data/funds.json`, `data/events.json`, `data/scale.json`, `data/facts.json`,
  `data/sources.json` and `data/changes.json`: compiled from public documents, each linked in its row.
- `data/csv/` and `data/json/`: the same data as flat tables, under the same terms.
- Figures inside `/you/`: OECD-NEA (2026), Sixty Years of Uranium Resources, Production and Demand in Perspective,
  https://doi.org/10.82155/3378-zd09, CC BY 4.0, read from its charts. This is an adaptation of an original work by the
  OECD. The opinions expressed and arguments employed in this adaptation should not be reported as representing the
  official views of the OECD or of its Member countries. Also the US Energy Information Administration, Monthly Energy
  Review, Table 8.2, public domain; UNdata electricity tables; World Bank population, CC BY 4.0; and Taiwan's population
  from Our World in Data, CC BY.
- `data/news.json`: headlines belong to their publishers and link to the original. The one-line summaries are this
  site's own.
- `data/world.json` and `data/borders.json`: Natural Earth outlines, public domain (borders packaged by world-atlas).
- `data/puzzle.json`: the daily puzzle, written from the reactor and mine files, so the ODbL applies to its reactor part.
- Drawings in `js/05-art.js` and `img/art/`: original work made for this site.

Nothing here is investment advice.
