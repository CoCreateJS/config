# [3.1.0](https://github.com/CoCreateJS/config/compare/v3.0.2...v3.1.0) (2027-01-01)


### Bug Fixes

* **config:** fall back when branch mapping is unresolved ([c6f16e6](https://github.com/CoCreateJS/config/commit/c6f16e671c68fa47468fbedcee448867d480b630))
* **config:** restore empty value fallback ([81adc16](https://github.com/CoCreateJS/config/commit/81adc1622079b67f83ba88a143ea1168b644131e))
* save pending modules/config changes ([8bf8f4b](https://github.com/CoCreateJS/config/commit/8bf8f4b4f99f6d9296976ed9aa605c6f9c51fa61))
* update [@cocreate](https://github.com/cocreate) dependencies ([5e3b26d](https://github.com/CoCreateJS/config/commit/5e3b26d8c0a1051e0120f232caef58216f7284d3))


### Features

* improve configuration persistence, resolution and isolation ([9b91989](https://github.com/CoCreateJS/config/commit/9b9198988f67896ddc79a6a1ccd6a4943adfdb2e))

## [3.0.2](https://github.com/CoCreateJS/config/compare/v3.0.1...v3.0.2) (2026-12-13)


### Bug Fixes

* update CoCreate dependency ranges ([91c2a5b](https://github.com/CoCreateJS/config/commit/91c2a5b3e115f3f4acca4130a45f952277420e74))

## [3.0.2](https://github.com/CoCreateJS/config/compare/v3.0.1...v3.0.2) (2026-12-10)


### Bug Fixes

* update CoCreate dependency ranges ([91c2a5b](https://github.com/CoCreateJS/config/commit/91c2a5b3e115f3f4acca4130a45f952277420e74))

## [3.0.1](https://github.com/CoCreateJS/config/compare/v3.0.0...v3.0.1) (2026-12-10)


### Bug Fixes

* scope runtime configuration by clusterId ([a1705d3](https://github.com/CoCreateJS/config/commit/a1705d3bf9b1c24e3af086a47ddf7533502cb7fc))
* update dependencies and release automation ([bbbf653](https://github.com/CoCreateJS/config/commit/bbbf653ced365da2da463b69b99af9dcddd63d5c))

# [3.0.0](https://github.com/CoCreateJS/config/compare/v2.0.2...v3.0.0) (2026-12-04)


* feat!: use camelCase identity fields ([517ad7a](https://github.com/CoCreateJS/config/commit/517ad7a51c5d0c641ec9a1a41047a7c632d8596b))


### Bug Fixes

* align CRUD methods with DB namespace ([284d006](https://github.com/CoCreateJS/config/commit/284d006ac9faa2febbba62ba3cc46fc08ea2abc4))
* **config:** use native browser localStorage ([8863e17](https://github.com/CoCreateJS/config/commit/8863e17a8654b16401adfeaccb353468f3808a3d))
* standardize execute database payloads ([1269117](https://github.com/CoCreateJS/config/commit/126911711fb07b659fc35a686dd1f0dddfa98e39))


### Features

* bind config queries to server scope ([a102fcd](https://github.com/CoCreateJS/config/commit/a102fcd6abf8e4bfe66da7f2d1a9f7f1d939bcc5))
* **config:** store global config in .cocreate ([ce14f90](https://github.com/CoCreateJS/config/commit/ce14f90c2d09946aa94a205a6edd860fce80caad))


### BREAKING CHANGES

* Replace organization_id and user_id contracts with organizationId and userId.

## [2.0.2](https://github.com/CoCreateJS/config/compare/v2.0.1...v2.0.2) (2026-11-07)


### Bug Fixes

* bump CoCreate dependency versions ([b5cfbae](https://github.com/CoCreateJS/config/commit/b5cfbae1a499fd160353e242c17c2d6bab676646))

## [2.0.1](https://github.com/CoCreateJS/config/compare/v2.0.0...v2.0.1) (2026-11-05)


### Bug Fixes

* upgrade CoCreate dependencies to v2 ([b93eb6f](https://github.com/CoCreateJS/config/commit/b93eb6f8844aaca1b0e1515c5d9bc15b227c94ae))

# [2.0.0](https://github.com/CoCreateJS/config/compare/v1.14.2...v2.0.0) (2026-11-02)


### Bug Fixes

* add Deno specific entries to .gitignore ([3694de8](https://github.com/CoCreateJS/config/commit/3694de82b76f1f5c883faa5fb477602cb74450c6))
* bump [@cocreate](https://github.com/cocreate) dependencies ([2340dbd](https://github.com/CoCreateJS/config/commit/2340dbdf6e7dd98b5b841997ec34577badbfd056))
* bump [@cocreate](https://github.com/cocreate) package versions ([2fd5f7c](https://github.com/CoCreateJS/config/commit/2fd5f7cf53c769b8aa9c9a1d630ae57600ad6bd5))
* bump versions ([7c6f57c](https://github.com/CoCreateJS/config/commit/7c6f57c77aceca53a2b4e785cc80723823292d6f))
* bump versions ([0f09995](https://github.com/CoCreateJS/config/commit/0f09995f65278dee122e22498e72bf3f64d886d3))
* bumped dependencies ([1acc2bf](https://github.com/CoCreateJS/config/commit/1acc2bf7d1e15fa3eda69f1e90c3eee8933e6635))
* correct collection name from `server_configs` to `servers_config` in query function ([e3c8c98](https://github.com/CoCreateJS/config/commit/e3c8c98396cd0b3ef9c4ac5be4509a7c6e416581))
* enhance configuration retrieval and caching mechanisms ([5ae1332](https://github.com/CoCreateJS/config/commit/5ae133231050f8eace11bc31d3224e93fc6d3e4a))
* formating ([2834cdf](https://github.com/CoCreateJS/config/commit/2834cdf6d9a86ec8c5e72b91f9c12f9ce8e80f83))
* remove driver handling ([5b6bf2f](https://github.com/CoCreateJS/config/commit/5b6bf2fe10ba61c82b7e1a90c6963538961a91a8))
* remove trailing slash from node_modules entry in .gitignore ([c8a3709](https://github.com/CoCreateJS/config/commit/c8a3709c8e3f7f594cf186e018644da3dd5dbfbb))
* replace legacy $filter field with filter ([e438072](https://github.com/CoCreateJS/config/commit/e438072d2ae9401376c97316947d5aa23a36430a))
* resolve configured prompt values ([46a7c41](https://github.com/CoCreateJS/config/commit/46a7c419c0d86d335027a9e9ab05402cfe8ccea9))
* update git url ([596d444](https://github.com/CoCreateJS/config/commit/596d444ae7ecaec5f1b07a7374b915026f44965f))
* update GitHub Actions to use latest versions and sync package.json description ([2cdd3c8](https://github.com/CoCreateJS/config/commit/2cdd3c8f459b2c6be97c4d3d9ebe1fd74fd51e11))
* update main entry point and remove browser exports in package.json ([779e079](https://github.com/CoCreateJS/config/commit/779e0793f5b09dba80cc938c247176df5a529b6f))


### Features

* align CoCreate repository and package naming ([b3aa11f](https://github.com/CoCreateJS/config/commit/b3aa11fbf769535f1c96d5314ff6a745d066989e))
* bump all dependencies ([d0b3214](https://github.com/CoCreateJS/config/commit/d0b3214b641a4e1b389cd602709fc58986065720))
* bumped all dependency versions ([f2f89c4](https://github.com/CoCreateJS/config/commit/f2f89c4631ab1f1a43967b4336e5ca6d64d8ba55))
* enhance documentation and added query function ([c502abc](https://github.com/CoCreateJS/config/commit/c502abce83a2449230640c924103364bbd453433))
* implement isomorphic config management with dynamic loading and storage handling ([f9bd24f](https://github.com/CoCreateJS/config/commit/f9bd24f6aea68bc18eb3792fdd96eabb2a9503dd))
* restructure configuration management with server and browser support ([7e4baf3](https://github.com/CoCreateJS/config/commit/7e4baf30cc3116212c35559fcf778ce84d0b0c3f))


### BREAKING CHANGES

* consumers must use the renamed CoCreate package and repository identities; the previous prefixed names are no longer supported.

## [1.14.2](https://github.com/CoCreateJS/CoCreate-config/compare/v1.14.1...v1.14.2) (2026-07-19)


### Bug Fixes

* set default branch to main ([d5b6372](https://github.com/CoCreateJS/CoCreate-config/commit/d5b63720d80bccff5dcd532eddbc943ce23f657b))

## [1.14.1](https://github.com/CoCreateJS/CoCreate-config/compare/v1.14.0...v1.14.1) (2026-07-17)


### Bug Fixes

* bump dependencies ([e7bd53e](https://github.com/CoCreateJS/CoCreate-config/commit/e7bd53ee2541d4979cbb836a438190bc4370bbf3))

# [1.14.0](https://github.com/CoCreateJS/CoCreate-config/compare/v1.13.5...v1.14.0) (2026-07-17)


### Features

* update automated workflow and release configuration for improved semantic release handling ([6b991f0](https://github.com/CoCreateJS/CoCreate-config/commit/6b991f0a58b23964e22b64d4b780d5da16b0a59e))

## [1.13.5](https://github.com/CoCreateJS/CoCreate-config/compare/v1.13.4...v1.13.5) (2026-07-14)


### Bug Fixes

* bump package versions ([4e62321](https://github.com/CoCreateJS/CoCreate-config/commit/4e623217d7355e95639c406dc2737f72c0270fb3))
* improve localStorage and cookie handling in get, set, and remove functions ([e6e4569](https://github.com/CoCreateJS/CoCreate-config/commit/e6e45699ee9e43ce8a7d452b9f287a83d76637c5))
* remove deprecated index.js file ([5e07438](https://github.com/CoCreateJS/CoCreate-config/commit/5e074389edb3b6b69c22211e1efaf94cb1874e6b))
* removed post install and add add packages to apprved list ([5ff4040](https://github.com/CoCreateJS/CoCreate-config/commit/5ff4040b39e2d346e21206304b603397dd40a029))
* semantic version handling ([d349cef](https://github.com/CoCreateJS/CoCreate-config/commit/d349cef4f4644ee53ea96f9a50a3fabbc5e46c7a))
* standardize cookie string concatenation in set and remove functions ([1a0dda3](https://github.com/CoCreateJS/CoCreate-config/commit/1a0dda32255fa3b523a49915262c4a897d29fdf0))
* update module export to ES6 syntax in release.config.js ([26284e2](https://github.com/CoCreateJS/CoCreate-config/commit/26284e2bcef427c9b260bef7b5996b24a77bf573))
* update package.json and refactor for module compatibility ([88b9a9c](https://github.com/CoCreateJS/CoCreate-config/commit/88b9a9c3047694d81d3b212ade49cd546d7aaebe))

## [1.13.4](https://github.com/CoCreateJS/CoCreate-config/compare/v1.13.3...v1.13.4) (2026-02-09)


### Bug Fixes

* root factory variable Module ([d84e48b](https://github.com/CoCreateJS/CoCreate-config/commit/d84e48bd96ce77643f596a6a9a0cb483c8b45119))

## [1.13.3](https://github.com/CoCreateJS/CoCreate-config/compare/v1.13.2...v1.13.3) (2026-01-19)


### Bug Fixes

* update worklow ([a892ab3](https://github.com/CoCreateJS/CoCreate-config/commit/a892ab32208f68b809729caf7c386f58fdb3ea61))

## [1.13.2](https://github.com/CoCreateJS/CoCreate-config/compare/v1.13.1...v1.13.2) (2025-05-01)


### Bug Fixes

* update [@cocreate](https://github.com/cocreate) dependencies ([9324b33](https://github.com/CoCreateJS/CoCreate-config/commit/9324b33ef24f8c480b7745736fc26f0962449c8e))

## [1.13.1](https://github.com/CoCreateJS/CoCreate-config/compare/v1.13.0...v1.13.1) (2025-04-30)


### Bug Fixes

* added css-loader ([d854a70](https://github.com/CoCreateJS/CoCreate-config/commit/d854a704d5a09b5395cbd5cad8d9d3ccebcc293e))
* update query attributes ([450af5a](https://github.com/CoCreateJS/CoCreate-config/commit/450af5ac8329dd5a6ad51972a81db2443763046b))
* updated cocreate modules versions ([71bf83b](https://github.com/CoCreateJS/CoCreate-config/commit/71bf83b40b4ac6bae2e9c90f23b1f18f8b778fd3))
* webpack.config and devdependencies ([53038da](https://github.com/CoCreateJS/CoCreate-config/commit/53038da2fbe4d8c8d4b2dcd0e503da5b30d6a871))

# [1.13.0](https://github.com/CoCreateJS/CoCreate-config/compare/v1.12.6...v1.13.0) (2024-11-04)


### Bug Fixes

* pretier.config.js and file formating ([4e0b01a](https://github.com/CoCreateJS/CoCreate-config/commit/4e0b01ab4c12fa32a5aa537869c93ccf3e0afa28))


### Features

* add prettier.config.js and format files ([4181c44](https://github.com/CoCreateJS/CoCreate-config/commit/4181c443ad09eb75661c253a956d298bba5e5846))
* add prettier.config.js and format files ([1c25d63](https://github.com/CoCreateJS/CoCreate-config/commit/1c25d633b86975afbb032a9be59e20fa2bd732ff))

## [1.12.6](https://github.com/CoCreateJS/CoCreate-config/compare/v1.12.5...v1.12.6) (2024-06-23)


### Bug Fixes

* bump dependencies ([a007182](https://github.com/CoCreateJS/CoCreate-config/commit/a007182e25aaa5e8952a7e48a6363d59386afdd0))

## [1.12.5](https://github.com/CoCreateJS/CoCreate-config/compare/v1.12.4...v1.12.5) (2024-06-23)


### Bug Fixes

* update dependencies ([46669a8](https://github.com/CoCreateJS/CoCreate-config/commit/46669a865ac7cbd97e4a48be5b3ae56609072225))

## [1.12.4](https://github.com/CoCreateJS/CoCreate-config/compare/v1.12.3...v1.12.4) (2024-06-12)


### Bug Fixes

* bump cocreate dependencies ([6944258](https://github.com/CoCreateJS/CoCreate-config/commit/6944258f92e401ed4a9380f6fba6f9d0422c3c70))
* svg icon class ([9577eff](https://github.com/CoCreateJS/CoCreate-config/commit/9577eff3a3640a22ae5257e7bdf7a5803e92cce6))

## [1.12.3](https://github.com/CoCreateJS/CoCreate-config/compare/v1.12.2...v1.12.3) (2024-04-29)


### Bug Fixes

* bump cocreate dependencies ([8935fdf](https://github.com/CoCreateJS/CoCreate-config/commit/8935fdf7a6542e08fd8086b5cc86697670bf38a1))

## [1.12.2](https://github.com/CoCreateJS/CoCreate-config/compare/v1.12.1...v1.12.2) (2024-02-05)


### Bug Fixes

* Removed https://cdn.CoCreateJS.com/latest/CoCreate.min.css ([848fb18](https://github.com/CoCreateJS/CoCreate-config/commit/848fb188578b677f7c8bd417e6e607dafce42837))

## [1.12.1](https://github.com/CoCreateJS/CoCreate-config/compare/v1.12.0...v1.12.1) (2024-01-11)


### Bug Fixes

* removed test logs ([5956d42](https://github.com/CoCreateJS/CoCreate-config/commit/5956d42fa2b5c1d13a5ab8c45bc5397e50d0e947))

# [1.12.0](https://github.com/CoCreateJS/CoCreate-config/compare/v1.11.0...v1.12.0) (2024-01-09)


### Features

* define config based on current git branch ([27c7fb3](https://github.com/CoCreateJS/CoCreate-config/commit/27c7fb3b1969c94063c2383cfaad352c255599e6))

# [1.11.0](https://github.com/CoCreateJS/CoCreate-config/compare/v1.10.0...v1.11.0) (2024-01-08)


### Features

* bumped CoCreate dependencies to their latest versions ([cbf3a42](https://github.com/CoCreateJS/CoCreate-config/commit/cbf3a4287e7063b1b1d2580d58cd3e558ae6f680))

# [1.10.0](https://github.com/CoCreateJS/CoCreate-config/compare/v1.9.0...v1.10.0) (2023-12-01)


### Features

* get config using CoCreate-config ([d6e0b22](https://github.com/CoCreateJS/CoCreate-config/commit/d6e0b2266674c34582cdddc0f36f6836ba1c11f1))

# [1.9.0](https://github.com/CoCreateJS/CoCreate-config/compare/v1.8.0...v1.9.0) (2023-11-25)


### Bug Fixes

* update licensing details ([0384b70](https://github.com/CoCreateJS/CoCreate-config/commit/0384b7042e18ee576d98dd92d32c32c7b0b9fba3))


### Features

* upgrade dependencies for latest features and fixes ([8003f7d](https://github.com/CoCreateJS/CoCreate-config/commit/8003f7dbeedcb6a87e4f3031b0e33aa05efc498e))

# [1.8.0](https://github.com/CoCreateJS/CoCreate-config/compare/v1.7.0...v1.8.0) (2023-11-25)


### Bug Fixes

* update nav, edit button and css path ([5bd9a9e](https://github.com/CoCreateJS/CoCreate-config/commit/5bd9a9ee4c64c88841b2c013d9ec3a91a780030d))


### Features

* upgrade dependencies for latest features and fixes ([16fa474](https://github.com/CoCreateJS/CoCreate-config/commit/16fa4746d8ce145ac82c325652bf6374650c4e85))

# [1.7.0](https://github.com/CoCreateJS/CoCreate-config/compare/v1.6.9...v1.7.0) (2023-11-19)


### Features

* update dependecies for th latest features and bug fixes ([09c74ee](https://github.com/CoCreateJS/CoCreate-config/commit/09c74ee9197167324361741914fe82a5bb76f52f))

## [1.6.9](https://github.com/CoCreateJS/CoCreate-config/compare/v1.6.8...v1.6.9) (2023-11-12)


### Bug Fixes

* bump dependencies for latest features ([4d229d8](https://github.com/CoCreateJS/CoCreate-config/commit/4d229d8943e4374c17481ebba5d19735c3e0b8a7))

## [1.6.8](https://github.com/CoCreateJS/CoCreate-config/compare/v1.6.7...v1.6.8) (2023-11-09)


### Bug Fixes

* meta name typo ([34e8181](https://github.com/CoCreateJS/CoCreate-config/commit/34e81814d323e7309531d65c16effff95fc61ece))
* update host ([bc3dbe4](https://github.com/CoCreateJS/CoCreate-config/commit/bc3dbe4f1b535783f6f71cc33d1a82566c0c8a91))

## [1.6.7](https://github.com/CoCreateJS/CoCreate-config/compare/v1.6.6...v1.6.7) (2023-11-03)


### Bug Fixes

* favicon.ico path ([6862ab1](https://github.com/CoCreateJS/CoCreate-config/commit/6862ab14c119520fbe1e82c81e05449d9393ceff))
* update dependencies to the lates versions ([ebcc2c9](https://github.com/CoCreateJS/CoCreate-config/commit/ebcc2c973a7a130e8d9390875fbebcf05b2130f7))

## [1.6.6](https://github.com/CoCreateJS/CoCreate-config/compare/v1.6.5...v1.6.6) (2023-10-25)


### Bug Fixes

* bump dependencies ([0e8d276](https://github.com/CoCreateJS/CoCreate-config/commit/0e8d2766bbbcfd8d512f897e542e9428f8b7f6c1))

## [1.6.5](https://github.com/CoCreateJS/CoCreate-config/compare/v1.6.4...v1.6.5) (2023-10-14)


### Bug Fixes

* bump dependencies ([0a6b1a3](https://github.com/CoCreateJS/CoCreate-config/commit/0a6b1a34fa5719e689f6ee63c6b48c22b00166ac))

## [1.6.4](https://github.com/CoCreateJS/CoCreate-config/compare/v1.6.3...v1.6.4) (2023-10-09)


### Bug Fixes

* bump dependencies ([ce6ecd8](https://github.com/CoCreateJS/CoCreate-config/commit/ce6ecd84077096a95feae6b4c9f47f00aa1c1b53))

## [1.6.3](https://github.com/CoCreateJS/CoCreate-config/compare/v1.6.2...v1.6.3) (2023-10-09)


### Bug Fixes

* bump dependencies ([8a17deb](https://github.com/CoCreateJS/CoCreate-config/commit/8a17deb2842858718401a199930ee8a7784a101d))

## [1.6.2](https://github.com/CoCreateJS/CoCreate-config/compare/v1.6.1...v1.6.2) (2023-10-09)


### Bug Fixes

* bump dependencies ([c081a9b](https://github.com/CoCreateJS/CoCreate-config/commit/c081a9beeec2554eed71c9b292641a9d549d75c4))

## [1.6.1](https://github.com/CoCreateJS/CoCreate-config/compare/v1.6.0...v1.6.1) (2023-10-09)


### Bug Fixes

* bump cocreate dependency versions ([44f3154](https://github.com/CoCreateJS/CoCreate-config/commit/44f31540249d75c046354c226af9d10776c07ef5))

# [1.6.0](https://github.com/CoCreateJS/CoCreate-config/compare/v1.5.2...v1.6.0) (2023-10-09)


### Features

* Persists config data in the client ([3904abd](https://github.com/CoCreateJS/CoCreate-config/commit/3904abdedd997ae1b47cd6613cdae2405680f96a))

## [1.5.2](https://github.com/CoCreateJS/CoCreate-config/compare/v1.5.1...v1.5.2) (2023-09-18)


### Bug Fixes

*  Add path and pathname ([84e58f6](https://github.com/CoCreateJS/CoCreate-config/commit/84e58f632d86d7b040e1857d5cc0f1234697857b))
* Update dCoCreate dpendencies to latest versions ([93fa3eb](https://github.com/CoCreateJS/CoCreate-config/commit/93fa3eb648d8d5dffb60ff3e912d5a5938e96995))

## [1.5.1](https://github.com/CoCreateJS/CoCreate-config/compare/v1.5.0...v1.5.1) (2023-08-21)


### Bug Fixes

* bump dependencies ([9453379](https://github.com/CoCreateJS/CoCreate-config/commit/94533792ca75a37082775de356d1db6acd1818d4))

# [1.5.0](https://github.com/CoCreateJS/CoCreate-config/compare/v1.4.0...v1.5.0) (2023-08-21)


### Features

* Update cocreate dependencies for the latest features and bug fixes ([cb6cdf3](https://github.com/CoCreateJS/CoCreate-config/commit/cb6cdf35168a5d25384bbe272526f2e7e1bbaa5b))

# [1.4.0](https://github.com/CoCreateJS/CoCreate-config/compare/v1.3.0...v1.4.0) (2023-08-21)


### Bug Fixes

* /dist/CoCreate.js updated to https://CoCreateJS.com/dist/CoCreate.js ([d98d3ab](https://github.com/CoCreateJS/CoCreate-config/commit/d98d3abe1a9ae7d05519114283df14149ec8e67e))
* replace cdn with /dist ([3054826](https://github.com/CoCreateJS/CoCreate-config/commit/3054826225c7d0afd618f93356caf741aa1aa5d2))
* update file uploader ([99d5aae](https://github.com/CoCreateJS/CoCreate-config/commit/99d5aaed04cc4556fe7325a59b623484553f31c3))


### Features

* configPath option to define a custom local config ([c2916b6](https://github.com/CoCreateJS/CoCreate-config/commit/c2916b69ca9bba1902742bbb0d481202819093d4))

# [1.3.0](https://github.com/CoCreateJS/CoCreate-config/compare/v1.2.0...v1.3.0) (2023-08-17)


### Features

* bump cocreate dependencies for the latest updates and features ([bfd5d83](https://github.com/CoCreateJS/CoCreate-config/commit/bfd5d834433805b9d3feccff272ca6c46fbf2fb1))

# [1.2.0](https://github.com/CoCreateJS/CoCreate-config/compare/v1.1.1...v1.2.0) (2023-08-16)


### Bug Fixes

* crud attributes renamed ([65c7d00](https://github.com/CoCreateJS/CoCreate-config/commit/65c7d002737329480f72a21bc27e47b9b7757122))
* replace -target -selector ([6a99f20](https://github.com/CoCreateJS/CoCreate-config/commit/6a99f20ffde424b52079fb548763b78e7b118574))
* webpack.config and package.json make use of mode=production instead of process.env ([9ddac48](https://github.com/CoCreateJS/CoCreate-config/commit/9ddac4805ffd76311d72622e2e79e6938c74ddd7))


### Features

* name attribute and variable renamed to key ([0e83c5c](https://github.com/CoCreateJS/CoCreate-config/commit/0e83c5c8da04cee37322839500c819a04b425937))

## [1.1.1](https://github.com/CoCreateJS/CoCreate-config/compare/v1.1.0...v1.1.1) (2023-06-16)


### Bug Fixes

* Update dependencies versions for [@cocreate](https://github.com/cocreate) libraries ([4029cd5](https://github.com/CoCreateJS/CoCreate-config/commit/4029cd5a5729552142eede455260f4a6b0913900))

# [1.1.0](https://github.com/CoCreateJS/CoCreate-config/compare/v1.0.9...v1.1.0) (2023-06-16)


### Features

* compare choices keys with configs to see if isAnswered ([c19762c](https://github.com/CoCreateJS/CoCreate-config/commit/c19762caf47633df9ca3c486337bb178d4e2d31f))

## [1.0.9](https://github.com/CoCreateJS/CoCreate-config/compare/v1.0.8...v1.0.9) (2023-06-15)


### Bug Fixes

* Updatae [@cocreate](https://github.com/cocreate) dependnenies to the latest versions ([dfd4bec](https://github.com/CoCreateJS/CoCreate-config/commit/dfd4bec8492745e2a290b3b57e7ab01963fe0c7b))

## [1.0.8](https://github.com/CoCreateJS/CoCreate-config/compare/v1.0.7...v1.0.8) (2023-06-15)


### Bug Fixes

* Add getValueFromObject to @cocreate/utils ([8c50c0a](https://github.com/CoCreateJS/CoCreate-config/commit/8c50c0a300cc0f6227a02746acfcef981755fb03))
* Update dependencies versions for [@cocreate](https://github.com/cocreate) libraries ([8b46bd8](https://github.com/CoCreateJS/CoCreate-config/commit/8b46bd8fbadf2c9a32e90c435e327d56fe193502))

## [1.0.7](https://github.com/CoCreateJS/CoCreate-config/compare/v1.0.6...v1.0.7) (2023-06-15)


### Bug Fixes

* Add getValueFromObject to @cocreate/utils ([cefebf6](https://github.com/CoCreateJS/CoCreate-config/commit/cefebf6f630563f77ac6d997a494d65c00a10dc1))

## [1.0.6](https://github.com/CoCreateJS/CoCreate-config/compare/v1.0.5...v1.0.6) (2023-06-15)


### Bug Fixes

* return config after dotNotationToObject ([97f0e63](https://github.com/CoCreateJS/CoCreate-config/commit/97f0e633f05d502dac7f88bb0deb216ac5143374))

## [1.0.5](https://github.com/CoCreateJS/CoCreate-config/compare/v1.0.4...v1.0.5) (2023-06-14)


### Bug Fixes

* Update dependencies versions for [@cocreate](https://github.com/cocreate) libraries ([12ae9f6](https://github.com/CoCreateJS/CoCreate-config/commit/12ae9f6c249f3fedd719597e772ac7bf6a6d2ea7))

## [1.0.4](https://github.com/CoCreateJS/CoCreate-config/compare/v1.0.3...v1.0.4) (2023-06-14)


### Bug Fixes

* handling of choices ([6b1844d](https://github.com/CoCreateJS/CoCreate-config/commit/6b1844d108ec4a679c44a4b3fa694841ff2161e6))

## [1.0.3](https://github.com/CoCreateJS/CoCreate-config/compare/v1.0.2...v1.0.3) (2023-06-14)


### Bug Fixes

* Update dependencies versions for [@cocreate](https://github.com/cocreate) libraries ([236cf62](https://github.com/CoCreateJS/CoCreate-config/commit/236cf6270e06b648d0996a4c2bd73e706fa52a91))

## [1.0.2](https://github.com/CoCreateJS/CoCreate-config/compare/v1.0.1...v1.0.2) (2023-06-14)


### Bug Fixes

* Update dependencies versions for [@cocreate](https://github.com/cocreate) libraries ([2d54d48](https://github.com/CoCreateJS/CoCreate-config/commit/2d54d481f92494e7f0ab18df4ecdb1848f35bfc4))

## [1.0.1](https://github.com/CoCreateJS/CoCreate-config/compare/v1.0.0...v1.0.1) (2023-06-14)


### Bug Fixes

* update action to config typo ([d13ef01](https://github.com/CoCreateJS/CoCreate-config/commit/d13ef011b037d9c6b0aece263ea30ac4c1f08df9))

# 1.0.0 (2023-06-13)


### Features

* Initial release ([570f2c7](https://github.com/CoCreateJS/CoCreate-config/commit/570f2c7180fe25a006d9d971b9f29bce90148229))
* option variable boolean treats value as a variable that is consumable byt other keys ([963115c](https://github.com/CoCreateJS/CoCreate-config/commit/963115c282a2ab514c6901351c1ac6c3a984e1c8))
