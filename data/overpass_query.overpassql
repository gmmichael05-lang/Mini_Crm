[out:json][timeout:180];
area["name"="Cebu City"]["boundary"="administrative"]->.a;
(
  nwr["amenity"="restaurant"]["name"](area.a);
  nwr["amenity"="cafe"]["name"](area.a);
  nwr["tourism"="hotel"]["name"](area.a);
);
out center tags;
