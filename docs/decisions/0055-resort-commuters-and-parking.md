---
title: Resort commuters, parking and highway buses
date: 2026-11-30
status: Accepted
phase: demand
source: chat
requirements: SIM-037, SIM-038, SIM-039, DATA-010, SHR-005
specs: 001, 003, 004
prs: 
---

# 0055 Resort commuters, parking and highway buses

## Question

The Roaring Fork BRT in the statewide draft drew 949 riders a day. RFTA's VelociRFTA bus rapid transit on the same road carried 1.136 million riders in 2025, about 3,100 a day. Patrick called the figure too low and asked for it to be improved. What was the model missing, and how should it be fixed?

## Options

- **Chosen:** Let buses run at highway speed outside cities (SIM-037). The model ran every BRT at 50 km/h, its city top speed, which put Glenwood Springs to Aspen at about 94 minutes against RFTA's published "about one hour". Outside cities the speed is now 80 km/h, so the trip takes 61 minutes. City segments, such as East Colfax, keep 50 km/h
- **Chosen:** Add commuters into job centres (SIM-038). The gravity model counts residents and visitors and is symmetric, so it misses the daily flow of workers into resort towns that cannot house them. A place can now carry the workers who come in each day and the places they live in. Aspen gets 5,500 and Snowmass Village 2,000, splitting the 7,500 a day that the Greater Roaring Fork Regional Housing Study gives for the Aspen to Snowmass area. Glenwood Springs gets that study's 2,400. Homes are the Roaring Fork and Colorado River valley towns, weighted by population and distance
- **Chosen:** Add a parking penalty (SIM-039). It adds extra minutes to car time where parking is scarce or paid: 15 at Aspen and 10 at Snowmass Village
- **Chosen:** Give Snowmass Village a visitor multiplier of 6, the same as Copper Mountain. Add a Snowmass BRT from Snowmass Village to Aspen, which meets the Roaring Fork BRT at a new Brush Creek park and ride stop
- **Rejected:** Spread commuters over every town within 80 km with no list of home places. In a test this sent about 35% of Aspen's commuters to the Eagle Valley, Leadville and Gunnison across closed or distant passes, because distance is measured in a straight line. Without a list the 80 km rule is still the fallback
- **Rejected:** Raise BRT top speed for every bus. That would also speed up city lines such as East Colfax, where 50 km/h is already generous
- **Rejected:** For now, put RFTA's existing buses in the baseline. Patrick chose to fix demand first (decision card, 29 November 2026). With them in the baseline, the BRT is scored only on the riders it adds over today's buses, so its figure will fall. That comes in a later change

## Consequences

The statewide draft goes from 104,297 to 107,625 new riders a day and from $32.9B to $33.3B. The cost per trip goes from $32.3 to $31.7 and stays grade D. Fare recovery goes from 91% to 92%.

The Roaring Fork BRT goes from 948 to 3,420 riders a day, and the Snowmass BRT adds 1,053. Together that is about 4,500. On the same corridor, VelociRFTA carried about 3,100 a day in 2025 and RFTA's local valley route about 2,500.

Blue River and Snake River BRT also get faster and gain riders: Blue River goes from 978 to 1,192 and Snake River from 506 to 590. Regions without the new curated values score as before, apart from the faster rural buses.

The new curated values reach the app only after the next data build. Until then the app scores with the faster buses and the Snowmass line alone, which gives 105,111 riders. The split between Aspen and Snowmass, the home lists, the 0.8 daily share, the parking minutes and the 80 km/h are all placeholders.

## Notes

Snowmass Village to Aspen is under 15 km, and both ends are on urban-mode lines. So under SIM-037 the model counts those trips as local riders only, which understates the Snowmass line.

## Sources

- Project chat, 29 November 2026: Patrick wrote "Roaring Fork BRT, 949 riders a day, is almost certainly too low - improve", and chose "Fix demand first, RFTA later" on the decision card about the RFTA baseline.
- [Greater Roaring Fork Regional Housing Study, Executive Summary](https://www.eaglecounty.us/Document%20Center/Departments%20&%20Services/Housing/Housing%20Guidelines%20&%20Studies/Greater%20Roaring%20Fork%20Regional%20Housing%20Study%20-%20Executive%20Summary.pdf) (2019, 2017 data): "The Aspen to Snowmass area imports an average of 7,500 workers per day, and Glenwood Springs is a net importer of 2,400 workers."
- [Aspen Journalism, 2026](https://aspenjournalism.org/alternate-route-into-aspen-now-included-in-traffic-counts/): VelociRFTA carried 1.136 million riders in 2025 and the L route 918,000; RFTA carried 5.074 million in all.
- [RFTA, VelociRFTA BRT](https://www.rfta.com/routes/velocirfta-brt/): "Travel to or from Aspen and Glenwood Springs in about one hour"; buses every 12 minutes or less at peak.
- [Eno Center, Aspen: VelociRFTA BRT](https://projectdelivery.enotrans.org/case-studies/aspen-velocirfta-brt/) (2025): Aspen would rather have workers and visitors use transit than build more parking.
- [RFTA, 2014 Regional Travel Patterns, executive summary](https://www.rfta.com/wp-content/uploads/2023/07/Executive-Summary-2014-Regional-Travel-Patterns.pdf): 88% of commuters with free parking at work drive, against 60% of those without it.
