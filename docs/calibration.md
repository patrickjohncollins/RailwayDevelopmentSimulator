# Calibration sources

This file lists published figures that the engine's parameters can be checked against (SIM-017). Nothing here is a calibrated value yet: every number in the engine is still a placeholder until a requirement cites at least two sources per world region and a maintainer accepts the fit.

All pages were read on 28 November 2026. Figures marked "derived" are arithmetic on the cited numbers, not quoted values.

## Construction cost

### High speed rail, new lines

| Case | Cost | Notes | Source |
| --- | --- | --- | --- |
| Spain | $21.8M per km | average of 10 lines, 13% tunnel | [Transit Costs Project, HSR cost by country](https://transitcosts.com/NYU/ANALYSIS/chartsHSR/costcountry.html) |
| France | $29.7M per km | 14 lines, 8% tunnel | same |
| Turkey | $38.1M per km | 10 lines | same |
| China | $47.7M per km | 18 lines | same |
| Germany | $51.9M per km | 6 lines, 33% tunnel | same |
| Italy | $58.4M per km | 6 lines | same |
| South Korea | $64.4M per km | 4 lines | same |
| Japan | $74.8M per km | 4 lines, 45% tunnel | same |
| United Kingdom | $207.9M per km | 2 lines | same |
| California HSR, Merced–Bakersfield | about $48M per km (derived) | $13.2 bn for 171 miles, year-of-expenditure dollars | [CHSRA 2025 Project Update Report](https://hsr.ca.gov/wp-content/uploads/2025/03/2025-Project-Update-Report-FINAL-030125-A11Y.pdf) |
| Brightline West | about $61M per km (derived) | $21.5 bn reported for 218 miles, not confirmed by the company | [ENR, October 2025](https://www.enr.com/articles/61572-brightline-west-costs-rise-35-as-las-vegascalifornia-line-plan-advances) |

The Transit Costs chart page does not state its price year. Engine default (SIM-002): $60M per km.

### Unit costs by terrain and structure

| Item | Cost | Source |
| --- | --- | --- |
| Double track, 300 km/h: easy / average / difficult terrain | €3M / €10M / €40M per km (2000 prices) | Baumgartner, in [EC unit cost study 2018](https://ec.europa.eu/regional_policy/sources/studies/assess_unit_cost_rail_en.pdf) |
| Double track, 100 km/h, average terrain | €7M per km | same |
| Bare double-track tunnel | €30M per km (range 20–70) | same |
| HS2 comparators: tunnels / viaducts | about £41M / £35M per km | PwC for HS2, in same |
| Electrification / signalling (Spain, 2010 base) | €1.1–1.35M / €1.0–1.25M per km | same |

### Alpine base tunnels

| Tunnel | Length | Cost | Source |
| --- | --- | --- | --- |
| Gotthard | 57 km | CHF 12.2 bn | [Swiss Federal Office of Transport](https://www.bav.admin.ch/en/nrla-new-rail-link-through-the-alps) |
| Ceneri | 15.4 km | CHF 3.6 bn | same |
| Lötschberg | 34.6 km | CHF 5.3 bn | same |
| Koralm railway | 33 km tunnel on 127 km | €6.1 bn | [Railway Gazette](https://www.railwaygazette.com/infrastructure/europes-number-one-rail-country-celebrates-koralmbahn-opening/70132.article) |
| Semmering | 27.3 km | €4.2 bn (2025 estimate) | [Wikipedia](https://en.wikipedia.org/wiki/Semmering_Base_Tunnel) |

Used by SIM-023.

### Regional rail upgrades (Colorado)

| Case | Cost | Source |
| --- | --- | --- |
| Front Range starter, Denver–Fort Collins, 72 miles | $332M (about $2.9M per km, derived) | [ENR](https://www.enr.com/articles/63344-colorado-rail-district-advances-47b-front-range-passenger-rail-delivery-plan) |
| Colorado Connector, Fort Collins–Pueblo, about 190 miles | about $4.7 bn (about $15M per km, derived) | same; [Axios Denver](https://www.axios.com/local/denver/2026/07/20/colorado-connector-train-cost-5-billion) |
| 2025 joint service plan, lowest-cost option | $885M | [CDOT joint service report](https://codot.gov/programs/ctio/agenda-item-documents/2025-agenda-item-documents/march/joint-service-report_march-1-2025.pdf) |

Used by SIM-025. Engine default (SIM-002): $6M per km.

### Trams and light rail

| Case | Cost | Source |
| --- | --- | --- |
| US surface light rail (0–20% tunnel), median | $56.5M per km (2019 PPP) | [Levy, from Eno data](https://pedestrianobservations.com/2021/01/18/sorry-eno-the-us-really-has-a-construction-cost-premium/) |
| Non-US surface light rail, median | $43.8M per km | same |
| New tramways: Germany / Britain / Australia | $32M / $118M / $165M per mile | [Works in Progress](https://worksinprogress.co/issue/turning-trains-into-trams/) |

Used by SIM-026. Engine default (SIM-002): $30M per km.

### Bus rapid transit

| Case | Cost | Notes | Source |
| --- | --- | --- | --- |
| US BRT with dedicated lanes | $2M–$10M per mile | GAO review of projects funded 2005–2012 | [GAO-12-811](https://www.gao.gov/assets/600/593006.txt) |
| East Colfax BRT, Denver | $255M, about $30M per mile (derived) | 8.5 miles, 28 stations; $19.5M a year to run | [FTA project profile](https://transit.dot.gov/sites/fta.dot.gov/files/2024-03/CO-East-Colfax-Avenue-BRT-Project-Profile-AR25.pdf) |
| Cleveland HealthLine | $200M, about $29M per mile (derived) | 6.8 miles, includes streetscape | [NACTO](https://nacto.org/case-study/euclid-avenue-brt-cleveland-oh/) |
| Minneapolis D Line, Seattle H Line, Utah UVX | $4.05M, $12.8M, over $19M per mile | 2022–2024 | [Oregon Metro, 2024](https://oregonmetro.gov/sites/default/files/2024/07/31/Bus-Rapid-Transit-case-study-report-20240607.pdf) |

SIM-002's BRT parameters ($10M per km, $1.5M a station, $8 per bus-km) are placeholders set so that East Colfax comes out near its real cost (SIM-037, decision 0044).

## Geometry

| Rule | Value | Source |
| --- | --- | --- |
| Passenger-only lines above 250 km/h | 3.5% max, 10 km average at most 2.5% | [Alignment notes after ENV 13803-1 and the TSI](https://structuralwizard.github.io/Rail/en/03Alignment) |
| New mixed-traffic lines, 160–250 km/h | 1.25% normal, 1.5% exceptional | same |
| Curve radius | R ≈ 11.8 × V² / (cant + cant deficiency), mm and km/h | same |

Used by SIM-024 and SIM-031.

## Operations and fares

| Measure | Value | Source |
| --- | --- | --- |
| US commuter rail operating cost, 2019 | $569 (legacy), $680 (new all-day), $856 (new peak-only) per revenue hour | [National Academies 2025, Table 5](https://www.nationalacademies.org/read/29128/chapter/6) |
| US commuter rail farebox recovery | about 50% (2019), about 25% (2023) | same |
| Zurich S-Bahn farebox recovery | 60% (2014) | [Wikipedia](https://en.wikipedia.org/wiki/Farebox_recovery_ratio) |
| Caltrain farebox recovery | 70% (2019) | same |
| Hong Kong MTR farebox recovery | 107% (2021) | same |
| Tokaido Shinkansen | 515 km, 2 h 21 min fastest, 372 trains and 432,000 riders a day (FY2023) | [JR Central](https://global.jr-central.co.jp/en/company/about_shinkansen) |

Open item: check whether the NTD revenue hours above count cars or trains. If cars, US regional operating cost is likely well above the engine's $25 per train-km.

## Ridership

| Measure | Value | Source |
| --- | --- | --- |
| Wait time with random arrivals | half the headway | [TCRP Report 95, chapter 9](https://www.trb.org/publications/tcrp/tcrp_rpt_95c9.pdf) |
| Weight of a wait minute vs an in-vehicle minute | 2.1 average over 50+ US models | same |
| Service (frequency) elasticity | about +0.5; commuter rail +0.5 to +0.9 | same; [Litman, VTPI](https://www.vtpi.org/tranelas.pdf) |
| Fare elasticity | bus about −0.3 short run; rail about −0.6 short run, −1.0 long run (Europe) | [Litman, VTPI](https://www.vtpi.org/tranelas.pdf) |
| Rail share of the rail-plus-air market | over 70% when rail takes under 3 hours | [Rodrigue, Geography of Transport Systems](https://transportgeography.org/contents/chapter5/rail-transportation-pipelines/passenger-rail-market-share-against-air-inter-city/) |
| Air door-to-door assumptions | 60 min check-in and boarding, 30 min at arrival, 500 km/h | [European Commission 2023](https://ec.europa.eu/regional_policy/sources/work/2023-rail-vs-air_en.pdf) |

Used by SIM-027, SIM-028 and SIM-029.
