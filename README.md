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

To check the app in Chrome, run `npm run e2e`. It builds the app and uses the
data of the server in `.env.local`. To run only some of the checks, add their
names: `npm run e2e -- paging phone`.

## Deployment

The app expects the API to be on the same host, so PocketBase serves it from its
public folder (`pb_public`).

The Docker image builds the app, replaces everything in `/public` with it, and
then stays idle. Mount the public folder of PocketBase there.

In CapRover, use a persistent directory with the same label in both apps. Apps
created with older versions of CapRover have `captain--` before the names of their
volumes, so the label doesn't match in a newer app. In that case, set a specific
host path in the new app: `/var/lib/docker/volumes/captain--<label>/_data`.

To deploy by hand, run `./build.sh` and copy the contents of `ui/dist`.

## License

Copyright (C) 2024 Previnder. Licensed under the GNU Affero General Public
License, version 3 or any later version, see [LICENSE](LICENSE).
