# CoCreate-config

A convenient chain handler allows user to chain multiple CoCreate components together. When one config is complete next one will start. The sequence goes untill all config completed. Grounded on Vanilla javascript, easily configured using HTML5 attributes and/or JavaScript API. Take it for a spin in our [playground!](https://CoCreateJS.com/docs/config)

![minified](https://img.badgesize.io/https://cdn.CoCreateJS.com/config/latest/CoCreate-config.min.js?style=flat-square&label=minified&color=orange)
![gzip](https://img.badgesize.io/https://cdn.CoCreateJS.com/config/latest/CoCreate-config.min.js?compression=gzip&style=flat-square&label=gzip&color=yellow)
![brotli](https://img.badgesize.io/https://cdn.CoCreateJS.com/config/latest/CoCreate-config.min.js?compression=brotli&style=flat-square&label=brotli)
![GitHub latest release](https://img.shields.io/github/v/release/CoCreateJS/config?style=flat-square)
![License](https://img.shields.io/github/license/CoCreateJS/config?style=flat-square)
![Hiring](https://img.shields.io/static/v1?style=flat-square&label=&message=Hiring&color=blueviolet)

![CoCreate-config](https://cdn.CoCreateJS.com/docs/CoCreate-config.gif)

## [Docs & Demo](https://CoCreateJS.com/docs/config)

For a complete guide and working demo refer to the [doumentation](https://CoCreateJS.com/docs/config)

## CDN

```html
<script src="https://cdn.CoCreateJS.com/config/latest/CoCreate-config.min.js"></script>
```

```html
<script src="https://cdn.CoCreateJS.com/config/latest/CoCreate-config.min.css"></script>
```

## NPM

```shell
$ npm i @cocreate/config
```

## yarn

```shell
$ yarn install @cocreate/config
```

## Browser defaults

Initialize compiled application defaults before reading them. Repeated calls merge
defaults, and existing configuration or runtime values retain their precedence.

```js
await Config.init({
    host: 'wss://app.example.com',
    plugins: {}
});

const host = Config.get('host');
```

## Server usage

Initialize Config with the composing server and keep the returned API on that
server. Server-side `query(type)` uses its organization, DB, cluster, server ID,
and worker scope automatically. Matching wildcard settings are merged first,
then more specific settings override them.

```js
server.config = await Config.init(server);

const settings = await server.config.query('service');
```

On the server, `Config.init(server)` continues to return an API bound to that
server context. The browser build has no server database, so `query(type)`
returns an empty object there.

# Table of Contents

-   [Table of Contents](#table-of-contents)
-   [Announcements](#announcements)
-   [Roadmap](#roadmap)
-   [How to Contribute](#how-to-contribute)
-   [About](#about)
-   [License](#license)

<a name="announcements"></a>

# Announcements

All updates to this library are documented in our [CHANGELOG](https://github.com/CoCreateJS/config/blob/master/CHANGELOG.md) and [releases](https://github.com/CoCreateJS/config/releases). You may also subscribe to email for releases and breaking changes.

<a name="roadmap"></a>

# Roadmap

If you are interested in the future direction of this project, please take a look at our open [issues](https://github.com/CoCreateJS/config/issues) and [pull requests](https://github.com/CoCreateJS/config/pulls). We would love to hear your feedback.

<a name="about"></a>

# About

CoCreate-config is guided and supported by the CoCreate Developer Experience Team.

Please Email the Developer Experience Team [here](mailto:develop@CoCreateJS.com) in case of any queries.

CoCreate-config is maintained and funded by CoCreate. The names and logos for CoCreate are trademarks of CoCreate, LLC.

<a name="license"></a>

# License

This software is dual-licensed under the GNU Affero General Public License version 3 (AGPLv3) and a commercial license.

-   **Open Source Use**: For open-source projects and non-commercial use, this software is available under the AGPLv3. The AGPLv3 allows you to freely use, modify, and distribute this software, provided that all modifications and derivative works are also licensed under the AGPLv3. For the full license text, see the [LICENSE file](https://github.com/CoCreateJS/config/blob/master/LICENSE).

-   **Commercial Use**: For-profit companies and individuals intending to use this software for commercial purposes must obtain a commercial license. The commercial license is available when you sign up for an API key on our [website](https://CoCreateJS.com). This license permits proprietary use and modification of the software without the copyleft requirements of the AGPLv3. It is ideal for integrating this software into proprietary commercial products and applications.

If you have not purchased a commercial license and intend to use this software for commercial purposes, you are required to sign up for an API key on our website.
