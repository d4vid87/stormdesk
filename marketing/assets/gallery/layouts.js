const layouts = [
  {
    "id": "console",
    "name": "Console",
    "group": "Everyday",
    "desc": "Read wind, gusts, pressure and rainfall alongside the next 12 hours and ten days.",
    "icon": "<g ><path d=\"M0 12h3V8h4V4h18v4h4v4h3v14h-4V14h-3v-4h-4V8H11v2H7v4H4v12H0zM12 22h3v-4h4v-4h4v4h-2v5h-2v5h-7z\"/></g>"
  },
  {
    "id": "classic",
    "name": "Classic",
    "group": "Everyday",
    "desc": "Keep six compact readings beside the clock, with forecasts and history below.",
    "icon": "<g ><path d=\"M13 2h6v2h5v2h5v2h3v3h-7v2h-6v2h-6v-2H7v-2H0V8h3V6h5V4h5zM0 15h6v2h6v2h8v-2h6v-2h6v4h-6v2h-6v2h-8v-2H6v-2H0zM0 23h6v2h6v2h8v-2h6v-2h6v4h-6v2h-6v2h-8v-2H6v-2H0z\"/></g>"
  },
  {
    "id": "pocket",
    "name": "Pocket",
    "group": "Everyday",
    "desc": "Check the essentials in one small window, without forecast charts or long tables.",
    "icon": "<g ><path d=\"M2 22h5v8H2zM10 16h5v14h-5zM18 9h5v21h-5zM26 2h5v28h-5z\"/></g>"
  },
  {
    "id": "wall",
    "name": "Wall",
    "group": "Everyday",
    "desc": "Read the time, temperature, wind and rain from across the room.",
    "icon": "<g  fill=\"#ffdc63\"><path d=\"M14 0h4v6h-4zM14 26h4v6h-4zM0 14h6v4H0zM26 14h6v4h-6zM4 4h4v4H4zM24 4h4v4h-4zM4 24h4v4H4zM24 24h4v4h-4zM12 8h8v2h2v2h2v8h-2v2h-2v2h-8v-2h-2v-2H8v-8h2v-2h2z\"/></g>"
  },
  {
    "id": "night",
    "name": "Nightstand",
    "group": "Everyday",
    "desc": "Keep the clock, temperature and alerts visible. Pair with Nocturne for a darker display.",
    "icon": "<g  fill=\"#c4ff7a\"><path d=\"M12 2h6v2h-4v4h-2v6h2v4h4v2h8v-2h4v4h-2v4h-4v2h-4v2H10v-2H6v-4H4v-4H2V10h2V8h2V6h2V4h4z\"/><path d=\"M24 2h2v4h4v2h-4v4h-2V8h-4V6h4z\" fill=\"#eaffcf\"/></g>"
  },
  {
    "id": "wind",
    "name": "Wind",
    "group": "Station",
    "desc": "See the wind direction, reported speed and gust, then inspect the last 24 hours.",
    "icon": "<g ><path d=\"M12 4h8v3h3v5h-3v3H2v-3h16V8h-4v2h-4V7h2zM25 12h5v8H0v-3h26v-2h-1zM5 23h15v3h2v4h-6v-3H5z\"/></g>"
  },
  {
    "id": "rain",
    "name": "Rain",
    "group": "Station",
    "desc": "Separate the total since midnight from the next peak chance and explore recorded rain.",
    "icon": "<g ><path d=\"M14 2h4v4h6v2h4v4h2v6H2v-6h2V8h4V6h6zM14 18h4v10h-2v2H8v-4H6v-4h4v4h4z\"/></g>"
  },
  {
    "id": "comfort",
    "name": "Comfort",
    "group": "Station",
    "desc": "Put feels-like temperature, humidity and sea-level pressure beside the temperature trend.",
    "icon": "<g ><path fill-rule=\"evenodd\" d=\"M14 2h4v4h2v4h3v4h3v4h2v8h-4v4H8v-4H4v-8h2v-4h3v-4h3V6h2zM8 18v6h4v2h4v-3h-4v-5z\"/></g>"
  },
  {
    "id": "storm",
    "name": "Storm watch",
    "group": "Station",
    "desc": "Keep warnings above wind, gust, rain and pressure. Check hourly conditions and recent wind.",
    "icon": "<g ><path fill-rule=\"evenodd\" d=\"M14 2h4v4h2v4h2v4h3v4h2v4h3v4h2v4H0v-4h2v-4h3v-4h2v-4h3v-4h2V6h2zM14 11v10h4V11zM14 23v4h4v-4z\"/></g>"
  },
  {
    "id": "hourly",
    "name": "Hourly",
    "group": "Forecast",
    "desc": "Pick a time to head out with the next 12 hours of temperature and precipitation chances.",
    "icon": "<g ><path fill-rule=\"evenodd\" d=\"M8 2h16v3h3v3h3v16h-3v3h-3v3H8v-3H5v-3H2V8h3V5h3zM10 6v2H8v2H6v12h2v2h2v2h12v-2h2v-2h2V10h-2V8h-2V6z\"/><path d=\"M14 9h4v7h5v4h-9z\"/></g>"
  },
  {
    "id": "days",
    "name": "Ten day",
    "group": "Forecast",
    "desc": "See the forecast range for each day on a common scale and switch forecast models.",
    "icon": "<g ><path fill-rule=\"evenodd\" d=\"M2 6h5V2h4v4h10V2h4v4h5v24H2zM6 14v12h20V14z\"/><path d=\"M9 17h4v4H9zM18 17h4v4h-4z\"/></g>"
  },
  {
    "id": "models",
    "name": "Model lab",
    "group": "Forecast",
    "desc": "Compare the next 24 hours across Tempest, GFS, ECMWF and ICON when available.",
    "icon": "<g ><path d=\"M13 2h6v2h5v2h5v2h3v3h-7v2h-6v2h-6v-2H7v-2H0V8h3V6h5V4h5zM0 15h6v2h6v2h8v-2h6v-2h6v4h-6v2h-6v2h-8v-2H6v-2H0zM0 23h6v2h6v2h8v-2h6v-2h6v4h-6v2h-6v2h-8v-2H6v-2H0z\"/></g>"
  },
  {
    "id": "planner",
    "name": "Planner",
    "group": "Forecast",
    "desc": "Plan the week with hourly detail and the ten-day outlook, without the history panels.",
    "icon": "<g ><path fill-rule=\"evenodd\" d=\"M2 6h5V2h4v4h10V2h4v4h5v24H2zM6 14v12h20V14z\"/><path d=\"M9 17h4v4H9zM18 17h4v4h-4z\"/></g>"
  },
  {
    "id": "trends",
    "name": "Trends",
    "group": "History",
    "desc": "Inspect recent observations with a full-width chart and a compact readings strip.",
    "icon": "<g ><path d=\"M0 16h6v-6h3V4h4v7h3v8h3v4h2v-7h3v-5h3v5h5v4h-7v8h-8v-5h-3v-7h-3v-4H9v8H0z\"/></g>"
  },
  {
    "id": "week",
    "name": "Week in review",
    "group": "History",
    "desc": "Compare seven days of measured conditions with the ten-day forecast.",
    "icon": "<g ><path fill-rule=\"evenodd\" d=\"M8 2h16v3h3v3h3v16h-3v3h-3v3H8v-3H5v-3H2V8h3V5h3zM10 6v2H8v2H6v12h2v2h2v2h12v-2h2v-2h2V10h-2V8h-2V6z\"/><path d=\"M14 9h4v7h5v4h-9z\"/></g>"
  }
];
