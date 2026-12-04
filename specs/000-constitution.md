# Constitution

These principles bind every spec, plan and change. A spec that conflicts with them must change, or the constitution must be amended first in its own pull request.

1. **Global from day one.** Nothing is hard-coded to one country or region. Distances, costs, populations and map data are keyed by location. Colorado is the first demo region, not a special case.
2. **Five modes, all first class.** High speed rail between cities, regional rail between towns, trams or trolleys and bus rapid transit in urban areas, and funiculars and cable cars on steep ground each have their own parameters, and networks where they feed one another score better. Bus rapid transit is in the model because cities weigh it against trams on the same streets (decision 0043); funiculars and cable cars are in it because they carry much of the travel in mountain regions such as Switzerland (decision 0062).
3. **Start from what exists.** Proposals are edits on top of the real network as mapped in OpenStreetMap, including disused corridors that could be reactivated.
4. **Construction and operations both count.** Every proposal carries a capital cost and an operating plan (frequency, hours, fleet, operating cost). Neither is optional.
5. **Transparent models.** Every number a user sees can be traced to a formula and parameter in a spec. Placeholder parameters are labelled as placeholders until calibrated against cited sources.
6. **Deterministic results.** The same proposal and parameters always give the same results, in the browser and on the server.
7. **Respect open data.** We follow the OpenStreetMap ODbL licence and the tile usage policies of OpenStreetMap and OpenRailMap. We never hot-link volunteer tile servers from the app and never write proposals into OpenStreetMap.
8. **Open by default.** Code is AGPL-3.0. Model parameter tables are CC BY 4.0. User proposals are CC BY-SA 4.0. OSM-derived data stays ODbL and is stored apart from user content.
9. **Fun, but honest.** Game elements (scores, challenges, badges) reward the same outcomes a planner would value, and never hide the underlying numbers.
10. **Safe with other people's input.** Anything a user can share is validated and size-limited on import and rendered as text, never as markup.
