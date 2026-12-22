# OmniNews

A web reader for newsgroups. It is the frontend of
[Discuit](https://github.com/discuitnet/discuit), changed to get its data from
[PocketBase](https://pocketbase.io). The backend of Discuit was removed.

## Development

Requires Node.js 22 or newer.

```shell
cd ui
npm ci
cp .env.example .env.local # and set the address of the PocketBase server
npm run dev
```

The site name and other settings are in `ui/site.config.ts`.

## Deployment

Run `./build.sh` and copy the contents of `ui/dist` to the public folder of
PocketBase (`pb_public`). The app expects the API to be on the same host.

## License

Copyright (C) 2024 Previnder. Licensed under the GNU Affero General Public
License, version 3 or any later version, see [LICENSE](LICENSE).
