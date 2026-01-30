import logging
from odoo import fields, models, api
from odoo.exceptions import ValidationError

logger = logging.getLogger(__name__)

class CallMonitoringWizard(models.TransientModel):
    _name = 'asterisk_plus.call_monitoring_wizard'
    _description = 'Call Monitoring Wizard'

    my_extn = fields.Char(string="Monitor's Extension", required=True, help='Extension used for monitoring')
    calling_number = fields.Char(string="Calling Number", required=True, help='Calling Number', readonly=True)
    called_number = fields.Char(string="Called Number", required=True, help='Called Number', readonly=True)
    # calling_name = fields.Char(string="Calling Name", required=True, help='Calling Name', readonly=True)
    # calling_user = fields.Many2one('res.users',string="Calling User", readonly=True)
    # answered_user = fields.Many2one('res.users', string="Answered User", readonly=True)
    # called_users = fields.Many2many('res.users', string="Called User",readonly=True)
    # direction = fields.Char(string="Direction", required=True, help='Direction', readonly=True)
    # partner = fields.Many2one('res.partner',string="Partner", readonly=True)
    # ref = fields.Char(string="ref", required=True, help='ref', readonly=True)
    # ref_name = fields.Char(string="Reference", required=True, help='Reference', readonly=True)
    # calling_user_img = fields.Binary(related='calling_user.image_1920', string="Calling User Image")
    # answered_user_img = fields.Binary(related='answered_user.image_1920', string="Answered User Image")
    # partner_img = fields.Binary(related='partner.image_1920', string="Partner Image")
    spy_mode = fields.Selection(
        selection=[("listen", "Listen"), ("whisper", "Whisper"), ("barge", "Barge")],
        string="Spy Mode",
        required=True,
        default="listen",
        help='Monitoring mode')
    active_call_id = fields.Char(string="Active Call ID")

    @api.model
    def default_get(self, fields_list):
        defaults = super().default_get(fields_list)
        asterisk_user = self.env.user.asterisk_users
        user = self.env['asterisk_plus.user'].search([
            ('id', '=', asterisk_user.id)], limit=1)
        context = self.env.context
        call = self.env['asterisk_plus.call'].search([('is_active', '=', True),('uniqueid','=',context['default_active_call_id'])])
        if context.get('default_active_call_id'):
            # call = self.env['asterisk_plus.call'].browse(context['default_active_call_id'])
            if call.exists():
                defaults.update({
                    'my_extn': user.exten,
                    'calling_number': call.calling_number,
                    # 'calling_name': call.calling_name,
                    'called_number': call.called_number,
                    # 'calling_user': call.calling_user,
                    # 'answered_user': call.answered_user,
                    # 'called_users': call.called_users,
                    # 'direction': call.direction,
                    # 'partner': call.partner,
                    # 'calling_user_img':call.calling_user_img,
                    # 'answered_user_img': call.answered_user_img,
                    # 'partner_img': call.partner_img,
                    # 'ref': call.ref,
                    # 'ref_name': call.ref_name
                    'active_call_id': call.id,
                })
                print(call.is_monitored,call.monitored_by,call.spy_mode)
        return defaults



    def execute_barging_called_number(self):
        logger.info(self.called_number)
        asterisk_user = self.env.user.asterisk_users
        user = self.env['asterisk_plus.user'].search([
            ('id', '=', asterisk_user.id)], limit=1)
        logger.info(self.active_call_id)
        call = self.env['asterisk_plus.call'].search(
            [('is_active', '=', True), ('id', '=', self.active_call_id)])
        if call:
            call.sudo().write({
                'is_monitored': True,
                'monitored_by': self.my_extn,
                'spy_mode': self.spy_mode
            })
            if self.spy_mode == "listen":
                call.listen_js(self.called_number)
            if self.spy_mode == "whisper":
                call.whisper_js(self.called_number)    
            if self.spy_mode == "barge":
                call.barge_js(self.called_number)

         
        # if (user.is_spy):
        #     user.sudo().write({
        #         'is_spy': False,
        #     })
        #     # action = {
        #     #     'Type':'UnSetCwDnd',
        #     #     'Action': 'DBDel',
        #     #     'Family': 'CW',
        #     #     'Key': exten,
        #     # }
        # else:
        #     user.sudo().write({
        #         'is_spy': True,
        #     })
        #     # action = {
        #     #     'Type': 'SetCwDnd',
        #     #     'Action': 'DBPut',
        #     #     'Family': 'CW',
        #     #     'Key': exten,
        #     #     'Val': 'ENABLED',
        #     # }
        return {
            'type': 'ir.actions.client',
            'tag': 'display_notification',
            'params': {
                'title': 'Monitoring Started',
                'message': f'Now monitoring {self.called_number} in {self.spy_mode} mode',
                'type': 'success',
                'sticky': False,
                'next': {'type': 'ir.actions.act_window_close'},
            },
        }

    def execute_barging_calling_number(self):
        print(self.calling_number)
        asterisk_user = self.env.user.asterisk_users
        user = self.env['asterisk_plus.user'].search([
            ('id', '=', asterisk_user.id)], limit=1)
        print(self.active_call_id)
        call = self.env['asterisk_plus.call'].search(
            [('is_active', '=', True), ('id', '=', self.active_call_id)])
        if call:
            call.sudo().write({
                'is_monitored': True,
                'monitored_by': self.my_extn,
                'spy_mode': self.spy_mode
            })
            if self.spy_mode == "listen":
                call.listen_js(self.calling_number)
            if self.spy_mode == "whisper":
                call.whisper_js(self.calling_number) 
            if self.spy_mode == "barge":
                call.barge_js(self.calling_number)           
        # if (user.is_spy):
        #     user.sudo().write({
        #         'is_spy': False,
        #     })
        #     # action = {
        #     #     'Type':'UnSetCwDnd',
        #     #     'Action': 'DBDel',
        #     #     'Family': 'CW',
        #     #     'Key': exten,
        #     # }
        # else:
        #     user.sudo().write({
        #         'is_spy': True,
        #     })
        #     # action = {
        #     #     'Type': 'SetCwDnd',
        #     #     'Action': 'DBPut',
        #     #     'Family': 'CW',
        #     #     'Key': exten,
        #     #     'Val': 'ENABLED',
        #     # }
        return {
            'type': 'ir.actions.client',
            'tag': 'display_notification',
            'params': {
                'title': 'Monitoring Started',
                'message': f'Now monitoring {self.calling_number} in {self.spy_mode} mode',
                'type': 'success',
                'sticky': False,
                'next': {'type': 'ir.actions.act_window_close'},
            },

        }

