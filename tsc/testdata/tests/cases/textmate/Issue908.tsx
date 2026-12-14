const view = (
    <InfoTooltip title={tooltip ?? ""}>
        <ListItemText primary={label ?? <Component ref={clickRef} />} />
    </InfoTooltip>
);
