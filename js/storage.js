const storage = window.localStorage;

function storageGetItem(key, defaultValue)
{
    if (storage == undefined)
        return defaultValue;

    const result = storage.getItem(key);
    if (result !== null)
    {
        return result;
    }
    return defaultValue;
}

function storageSetItem(key, value)
{
    if (storage == undefined)
        return;

    return storage.setItem(key, value);
}

export {storageGetItem, storageSetItem}
