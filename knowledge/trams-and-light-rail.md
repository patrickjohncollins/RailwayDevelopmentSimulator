---
title: Trams and light rail
summary: What makes a tram line fast and busy, why many US streetcars failed, and how tram-trains reach the suburbs.
modes: tram
requirements: SIM-002, SIM-007, SIM-013, SIM-026, UI-003
updated: 2026-11-28
---

A tram's speed and ridership come from its right-of-way and its frequency, not from the vehicle. Trams on their own lanes average 14–23 km/h with stops about 500 m apart. Streetcars stuck in car traffic are barely faster than walking.

## Speed depends on the right-of-way

| Line | Average scheduled speed, km/h | Right-of-way |
| --- | --- | --- |
| Paris region express trams T11–T13 | over 30 | mostly railway corridors |
| Paris T2 | 23.2 | mostly a former railway |
| Paris T9 | 19.5 | own lanes in the street |
| French trams on their own lanes | 14–18 | stops 400–500 m apart |
| Bordeaux | about 18 (21 planned) | 12 in the centre |
| Salt Lake City S-Line streetcar | about 16 (2 miles in 12 minutes) | |
| Toronto 501 streetcar | 9.5 | mixed traffic |

Signal priority helps but does not match a fully separate line; every junction and turn slows a tram.

## Around the world

In 2021 there were 404 cities with trams or light rail and about 15,800 km of line. Europe has 58% of the track but about 75% of the riders, roughly 1.2 million trips per km a year (derived). European networks have 17,183 stops on 9,129 km, about one every 530 m (derived).

## US streetcars: what went wrong

| Line | Length | Cost | Riders a day |
| --- | --- | --- | --- |
| Tucson Sun Link | 4 miles | $200M | about 4,000 |
| Detroit QLINE | 3.3 miles | | about 3,000, down 40% after a $1 fare |
| Salt Lake City S-Line | 2 miles | $37M | about 1,000 (3,000 forecast) |
| Atlanta | 2.7 miles | $98M | under 1,000; $5M a year to run |
| Dallas Oak Cliff | 1.6 miles | $50M | 150–300 |

The same causes come up each time: running in car traffic, lines only 1–4 miles long, a tram only every 15–20 minutes, and routes chosen to attract property development rather than to carry travellers. Tucson, the best of them, serves a university of about 40,000 students.

## Tram-trains: the Karlsruhe model

- In 1992 Karlsruhe ran its trams onto the main-line railway to Bretten. Daily trips rose from about 2,000 to about 18,000.
- The network now covers over 660 km and carries about 170 million passengers a year. Its vehicles run on both tram power (750 V DC) and railway power (15 kV AC).
- The gain is the one-seat ride: people from small towns reach the city-centre streets without changing trains. Saarbrücken, Kassel, Sheffield and RandstadRail in the Netherlands followed.
- Capacity is the limit: a 75 m tram-train carries about 8,800 passengers an hour, against over 50,000 on Munich's S-Bahn trunk.

## In the simulator

- Trams run at up to 50 km/h and lose 1 minute at each stop (SIM-002, SIM-007). With stops 500 m apart that gives about 18 km/h, in line with French trams on their own lanes.
- Tram local ridership grows with the square root of frequency (SIM-013), which matches the usual finding that 10% more service brings about 5% more riders.
- Stations closer than 300 m trigger a warning (UI-003).
- SIM-026 proposes a choice of right-of-way: in the street on own lanes, fully separate light rail, or mixed with traffic at a much lower speed.

## Sources

- [Chitti, Build trams, but build them well](https://marcochitti.substack.com/p/build-trams-but-build-them-well)
- [UITP, The global tram and light rail landscape, 2023](https://cms.uitp.org/wp/wp-content/uploads/2023/06/Statistics-Brief-LTR-May2023.pdf)
- [Streetsblog, Laying track is no guarantee riders will come](https://usa.streetsblog.org/2016/05/12/reminder-just-laying-track-is-no-guarantee-riders-will-come)
- [Streetsblog, The problem with America's new streetcars](https://nyc.streetsblog.org/2017/10/04/the-problem-with-americas-new-streetcars)
- [Bloomberg CityLab, US streetcars aren't meeting the standards of good transit](https://www.bloomberg.com/news/articles/2014-09-03/overall-u-s-streetcars-just-aren-t-meeting-the-standards-of-good-transit)
- [Works in Progress, Turning trains into trams](https://worksinprogress.co/issue/turning-trains-into-trams/)
- [Karlsruhe model (Wikipedia)](https://en.wikipedia.org/wiki/Karlsruhe_model)
