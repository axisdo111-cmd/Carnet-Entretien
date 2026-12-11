/**
 * Point d'entrée de la couche base de données : un module par table ou par usage.
 *
 * Les écrans importent depuis `@/db` ; le schéma et les migrations restent dans `./schema`.
 */
export * from './analysis';
export * from './fuel';
export * from './import';
export * from './maintenance';
export * from './repairs';
export * from './vehicles';
