require.config({

    deps: ['main'],

    wrapShim: true,

    paths: {
        tmpl: '../templates',
        tuna: './vendor/tuna',
        // Backbone.Marionette 2.4.1 was written for these versions: newer ones
        // of jQuery, Backbone and Underscore take a migration of Marionette.
        // The three files are the npm packages', unchanged.
        jquery: './vendor/jquery-2.2.4.min',
        backbone: './vendor/backbone-1.3.3.min',
        underscore: './vendor/underscore-1.9.1.min',
        'backbone.marionette': './vendor/backbone.marionette',
        'backbone.wreqr': './vendor/backbone.wreqr',
        hbs: './vendor/hbs',
        requireLib: './vendor/require',
        'backbone.modal': './vendor/backbone.modal',
        'handlebars-v4.7.8': './vendor/handlebars-v4.7.8'
    },

    shim: {
        'backbone.modal': {
            deps: ['backbone', 'backbone.marionette'],
            exports: 'backbone.modal'
        },

        'tuna': {
            deps: [],
            'exports': 'Tuna'
        }
    }
});

requirejs.onError = function(err) {
    document.body.style.background = 'white';
    document.body.style.color = 'black';
    document.body.style.fontFamily = 'monospace';
    document.body.style.padding = '20px';
    document.body.innerHTML =
        '<h2>RequireJS Error: ' + err.requireType + '</h2>' +
        '<p>Failed modules: ' + (err.requireModules || []).join(', ') + '</p>' +
        '<pre>' + err.stack + '</pre>';
};
