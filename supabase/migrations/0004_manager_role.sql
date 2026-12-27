-- Office logins: program manager, front desk and HR. A new enum value must be committed before it is used, so it has its own file.
alter type member_role add value if not exists 'manager';
