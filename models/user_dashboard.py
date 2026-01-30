from odoo import models, fields, api


class UserDashboard(models.Model):
    _name = 'asterisk_plus.user_dashboard'
    _description = 'User Dashboard Configuration'

    name = fields.Char(string="Dashboard Name", required=True)
    user_id = fields.Many2one('res.users', string="User", required=True)
    is_active = fields.Boolean(string="Active", default=True)
    config = fields.Text(string="Configuration (JSON)")
    is_admin_dashboard = fields.Boolean(string="Admin Dashboard")

    _sql_constraints = [
        ('user_unique', 'UNIQUE(user_id, is_admin_dashboard)',
         'Each user can have only one admin dashboard'),
    ]